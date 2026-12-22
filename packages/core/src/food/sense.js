// What a person means by a bare food word — the re-rank every searcher
// shares, and the gate that keeps non-food out.
//
// FNDDS describes foods as eaten, head food first ("Egg, whole, fried"), and
// marks its defaults: "NFS" (not further specified), "NS as to …". Prefer
// those and plain variants; avoid qualifiers the line never said; never baby
// food unless asked; a brand counts against a food unless the line named it
// or named the product exactly. An alias ("Coke" for "Soft drink, cola")
// vouches for a food only when the whole alias is in the query.
//
// Matching: an exact word stem counts 1, a compound ("milkshake" for "milk
// shake") 0.9, a one-letter typo 0.85, a two-letter typo 0.7, an alias 0.9 of
// that. A typo is considered only for a word no candidate spells exactly, and
// only the way people mistype — first letter kept, four letters or more, at
// most a third of the word off, checked on the raw word rather than the stem.

import { tokens } from "./words.js"

const BABY = /\b(baby\s?food|infant|toddler)/i
const ASKS_BABY = /^(babi|baby|infant|toddler)/
const DEFAULTS = new Set(["whole", "regular", "plain", "nfs", "ns", "raw", "cook"])
const NOT_BRANDS = new Set(["NFS", "NS", "USDA", "RTE"])
// "NS as to cooking method" says nothing was specified; its words are not qualifiers.
const QUALIFIER_FREE = /^(NFS|NS as to)\b/i
const FUZZY_CREDIT = { 1: 0.85, 2: 0.7 }
const NONE = []

// Brands in USDA names: "(Doritos)", "KELLOGG'S", "BIG MAC". A lower-case
// parenthesis is a synonym ("Coriander (cilantro)"), not a brand.
function brandTokens(description) {
	const parens = description.match(/\(([A-Z][^)]*)\)/g) ?? []
	const caps = (description.match(/\b[A-Z][A-Z'&-]{2,}\b/g) ?? []).filter((word) => !NOT_BRANDS.has(word))
	return tokens([...parens, ...caps].join(" "))
}

/** Edits between two words when one could be a typo of the other — 1 or 2 — else null. */
export function typoDistance(a, b) {
	const shortest = Math.min(a.length, b.length)
	if (a[0] !== b[0] || shortest < 4 || Math.abs(a.length - b.length) > 2) return null
	const limit = Math.min(2, Math.floor(shortest / 3))
	let prev = Array.from({ length: b.length + 1 }, (_, j) => j)
	for (let i = 1; i <= a.length; i++) {
		const row = [i]
		for (let j = 1; j <= b.length; j++) {
			row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
		}
		prev = row
	}
	return prev[b.length] <= limit ? prev[b.length] : null
}

// Everything about one food's name the rules need, computed once per food.
const PARSED = new Map()
function parsed(food) {
	const known = PARSED.get(food.id)
	if (known) return known
	const rawSegments = food.name.split(/,\s*/)
	const segments = rawSegments.map((segment) => tokens(segment))
	const aliases = (food.aliases ? food.aliases.split(" ; ") : []).map((alias) =>
		tokens(alias).filter((t) => t.stem !== "nfs")
	)
	const all = segments.flat()
	const seg0 = segments[0] ?? NONE
	const brand = brandTokens(food.name)
	const plainStems = new Set(
		tokens(food.name.replace(/\(([A-Z][^)]*)\)/g, " ").replace(/\b[A-Z][A-Z'&-]{2,}\b/g, " ")).map((t) => t.stem)
	)
	const entry = {
		aliases,
		all,
		seg0,
		segments,
		brand,
		plainStems,
		distinctBrand: brand.filter((t) => !plainStems.has(t.stem)),
		front: [...seg0, ...(segments[1] ?? NONE)],
		joined: all.slice(0, -1).map((t, i) => t.word + all[i + 1].word),
		stems: new Set([...all, ...aliases.flat()].map((t) => t.stem)),
		qualifierFree: new Set(
			segments
				.filter((_, i) => QUALIFIER_FREE.test(rawSegments[i]))
				.flat()
				.map((t) => t.stem)
		),
		nfsAt: rawSegments.findIndex((segment) => /^NFS$/i.test(segment.trim())),
		hasNs: /\bNS as to\b/.test(food.name),
		baby: BABY.test(food.name),
	}
	PARSED.set(food.id, entry)
	return entry
}

/** How well one token is found in a pool: 1 exact stem, 0.9 compound, 0.85/0.7 a typo (when allowed), 0 absent. */
function match(token, pool, joined = NONE, fuzzy = true) {
	if (pool.some((t) => t.stem === token.stem)) return 1
	if (joined.includes(token.word)) return 0.9
	if (!fuzzy) return 0
	let best = 0
	for (const t of pool) {
		const distance = typoDistance(token.word, t.word)
		if (distance !== null) best = Math.max(best, FUZZY_CREDIT[distance])
	}
	return best
}

function scored(query, fuzzy, candidate) {
	const p = parsed(candidate.food)
	const found = (i, pool, joined) => match(query[i], pool, joined, fuzzy[i])
	const best = query.map((_, i) => {
		const inDescription = found(i, p.all, p.joined)
		const inAlias = 0.9 * Math.max(0, ...p.aliases.map((alias) => found(i, alias)))
		return Math.max(inDescription, inAlias)
	})
	// An alias that is the whole query — "Coke" — is USDA saying this is the name; it stands as a head match.
	const aliasExact = p.aliases.some(
		(alias) => alias.length === query.length && alias.every((t) => query.some((q) => q.stem === t.stem))
	)
	const coverage = aliasExact ? 1 : best.reduce((sum, value) => sum + value, 0) / query.length
	const headFound = aliasExact || best.at(-1) > 0
	// The head food leads the name, or the query is one whole segment of it ("White potato, french fries").
	const segmentMatch = p.segments.some(
		(segment) =>
			segment.length > 0 && segment.every((t) => match(t, query) > 0) && query.every((_, i) => found(i, segment) > 0)
	)
	const descriptionLead = aliasExact || segmentMatch || query.some((_, i) => found(i, p.seg0, p.joined) > 0)
	const aliasLead = p.aliases.some((alias) => alias.length > 0 && alias.every((t) => match(t, query) > 0))
	const headFront = aliasExact || found(query.length - 1, p.front, p.joined) > 0
	const firstWord = aliasExact || (p.seg0.length > 0 && query.some((_, i) => found(i, [p.seg0[0]]) > 0))
	const brandStems = new Set(p.brand.map((t) => t.stem))
	const named = query.some((_, i) => found(i, p.distinctBrand) > 0)
	const productNamed = p.seg0.filter((t) => !brandStems.has(t.stem)).every((t) => match(t, query) > 0)
	const extras = p.front.filter(
		(t) => !brandStems.has(t.stem) && !DEFAULTS.has(t.stem) && !p.qualifierFree.has(t.stem) && match(t, query) === 0
	).length

	let sense = 5 * coverage
	if (descriptionLead) sense += 2
	else if (aliasLead) sense += 1
	sense += headFront ? 1 : 0
	sense += firstWord ? 0.8 : 0
	sense += candidate.food.source === "fndds" ? 0.6 : 0
	if (p.nfsAt === 1 && extras === 0) sense += 1
	else if (p.nfsAt >= 1) sense += 0.3
	sense += p.hasNs ? 0.4 : 0
	sense += p.front.some((t) => DEFAULTS.has(t.stem)) ? 0.3 : 0
	sense -= 0.3 * extras
	sense -= 0.03 * p.all.length
	if (p.brand.length > 0) {
		if (named) sense += 1
		else if (productNamed) sense -= 0.3
		else sense -= 1.5
	}

	const babyOnly = p.baby && !query.some((q) => ASKS_BABY.test(q.stem))
	const gate = coverage >= 0.5 && headFound && (descriptionLead || aliasLead || headFront || named) && !babyOnly
	// The query names the food, not a word inside its name: "snow" is not a snow cone.
	const core = p.seg0.filter((t) => !brandStems.has(t.stem))
	const headNamed = core.length > 0 && core.every((t) => match(t, query) > 0)
	const headNoun = core.length > 0 && found(query.length - 1, [core.at(-1)]) > 0
	const inside = query.length > 1 && query.every((_, i) => found(i, p.seg0, p.joined) > 0)
	const names = aliasExact || segmentMatch || headNamed || headNoun || inside
	return { ...candidate, sense, coverage, gate, names }
}

/** The candidates that could be `name`, best sense first; [] when none could — the non-food verdict. */
export function foodSense(name, candidates) {
	const query = tokens(name)
	if (query.length === 0) return []
	// A typo is considered only for a word no candidate spells exactly: "beer" is beer, not beef.
	const fuzzy = query.map((q) => !candidates.some((c) => parsed(c.food).plainStems.has(q.stem)))
	return candidates
		.map((candidate) => scored(query, fuzzy, candidate))
		.filter((candidate) => candidate.gate)
		.sort((a, b) => b.sense - a.sense)
}
