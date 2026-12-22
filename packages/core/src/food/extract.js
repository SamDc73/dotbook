// The food-shaped pieces of a line: `had 3 eggs, 2 slices of toast with butter
// and a coffee` → eggs ×3, toast ×2 slices, butter, coffee. This only cuts the
// line up and says how strongly it reads as eating; whether a piece is a food
// is the matcher's call (read.js). Offsets point into the text, which is never
// changed — the log underlines the words where they stand.

import { SPELLED, UNIT_BY_SPELLING } from "./units.js"

// Where one thing ends and the next begins. A slash splits only between words
// (`1/2 avocado` is a half), a dot only at a sentence's end (`1.5l`).
const BREAK =
	/[,;:+&()[\]\n]|[—–→]|\s-+>?\s|\/(?!\d)|\.(?=\s|$)|\b(?:and|with|w|plus|then|after|before|while|at|for|from|to|on|in|by|but|because|when|during|until|around|like)\b/gi

const NUMBER = String.raw`\d+\s\d\/\d|\d+\/\d+|\d+(?:[.,]\d+)?|[½¼¾⅓⅔]`
const SPELLED_NUMBER = Object.keys(SPELLED).join("|")
const LEADING = new RegExp(
	`^(?:(${NUMBER})\\s?x?|x\\s?(${NUMBER})|(?:an?\\s+)?(${SPELLED_NUMBER})\\b(?:\\s+an?\\b)?)\\s*`,
	"i"
)
const TRAILING = new RegExp(`\\s+(?:x\\s?(${NUMBER})|(${NUMBER})\\s?x|(${NUMBER})\\s?([a-z]+)?)$`, "i")
const TYPED_KCAL = /~?(\d+(?:\.\d+)?)\s?(?:kcals?|cals?|calories)\b/i

// Words before a food that say it was eaten. A meal's name says so too.
const EATING =
	/\b(?:had|have|having|ate|eat|eating|eaten|drank|drink|drinking|breakfast|brunch|lunch|dinner|supper|snack|snacks|snacked|dessert|meal|food)\b/i
// The ones that leave no doubt: `had` a meeting is not a meal.
const SURELY_EATING =
	/\b(?:ate|eat|eating|eaten|drank|drinking|breakfast|brunch|lunch|dinner|supper|snack|snacks|snacked|dessert|meal|food)\b/i
// Words that say it was not: bought, cooked for later, skipped, only wanted — or calories burned.
const NOT_EATEN =
	/\b(?:buy|bought|buying|order|ordered|groceries|shopping|no|not|without|didn'?t|don'?t|skip|skipped|skipping|avoid|avoided|craving|cravings|crave|want|wanted|wanna|need|wash|washed|clean|cleaned|burn|burned|burnt|burning)\b/i
// Dropped from either end of a piece; what is left is the food's name.
const FILLER =
	/^(?:had|have|having|ate|eat|eating|eaten|drank|drink|drinking|took|take|got|get|made|make|making|cook|cooked|cooking|finished|breakfast|brunch|lunch|dinner|supper|snack|snacks|snacked|dessert|meal|food|a|an|the|my|some|more|another|of|just|only|also|was|is|nice|good|great|quick|morning|evening|afternoon|late|early|homemade|leftover|leftovers|today|again|fun|ready|done|i|and)$/i

const MAX_WORDS = 5
// Nobody counts out more of anything: `race 4 191648` ends in some other number.
const MAX_COUNT = 100
// `lunch: huel, a banana and tea` lists foods; `lunch with sam` does not.
const LISTED = new Set([null, "", ",", ":", "+", "&", "and", "plus", "then"])

/** `lunch`, `snack`: the name of a meal, which holds foods but is not one. */
export function isMeal(name) {
	return new RegExp(`^${EATING.source}$`, "i").test(name)
}

/**
 * @param {string} text  a line's body (after its time), or one template item
 * @param {{ eating?: boolean }} [options]  what is around the text already says it was eaten
 * @returns {{ at: number, length: number, name: string, qty: number|null, unit: string|null,
 *             typedKcal: number|null, eating: boolean, unsure: boolean, joined: string|null }[]}
 *   `unit` is canonical (units.js). `eating`: the words around it say it was
 *   eaten, `unsure` so plainly that a name no table knows is still worth showing. `joined`: the word that tied it to the piece before (`and`, `with`).
 */
export function foodPieces(text, { eating: told = false } = {}) {
	const pieces = []
	let eating = told
	let surely = told
	let refused = false
	for (const { at, raw, joined } of split(text)) {
		// A denial covers what follows it (`bought eggs, milk`) until eating is mentioned again.
		if (NOT_EATEN.test(raw)) refused = true
		else if (EATING.test(raw)) refused = false
		eating = eating || EATING.test(raw)
		surely = surely || SURELY_EATING.test(raw)
		if (refused) continue
		const piece = read(raw, at)
		const last = pieces.at(-1)
		if (piece.name === "") {
			// `oats (60g)`, `pizza, 800 kcal`: an amount on its own belongs to the food before it.
			if (last && last.qty === null && piece.qty !== null) Object.assign(last, { qty: piece.qty, unit: piece.unit })
			if (last && last.typedKcal === null) last.typedKcal = piece.typedKcal
			// `lunch 650 kcal`: a meal nobody itemised still counts.
			if (!last && piece.typedKcal !== null && EATING.test(raw)) {
				pieces.push({ ...meal(raw, at, piece), eating, unsure: false, joined })
			}
			continue
		}
		if (piece.name.split(/\s+/).length > MAX_WORDS) continue
		pieces.push({ ...piece, eating, unsure: surely && LISTED.has(joined), joined })
	}
	return pieces
}

/** The text between breaks, with where it starts and the break before it. */
function split(text) {
	const parts = []
	let at = 0
	let joined = null
	for (const match of text.matchAll(BREAK)) {
		parts.push({ at, raw: text.slice(at, match.index), joined })
		at = match.index + match[0].length
		joined = match[0].trim().toLowerCase()
	}
	parts.push({ at, raw: text.slice(at), joined })
	return parts.filter((part) => part.raw.trim() !== "")
}

/** One piece: the energy typed into it, its amount, and the name left between them. */
function read(raw, offset) {
	const energy = TYPED_KCAL.exec(raw)
	const typedKcal = energy ? Number(energy[1]) : null
	// Blanked, not cut, so every offset still points into the line.
	const span = { start: 0, end: raw.length, text: energy ? blank(raw, energy.index, energy[0].length) : raw }
	trim(span)
	const written = leadingAmount(span) ?? trailingAmount(span)
	const amount = written?.unit === null && written.qty > MAX_COUNT ? null : written
	trim(span)
	return {
		at: offset + span.start,
		length: span.end - span.start,
		name: span.text.slice(span.start, span.end).toLowerCase(),
		qty: amount?.qty ?? null,
		unit: amount?.unit ?? null,
		typedKcal,
	}
}

function meal(raw, offset, piece) {
	const word = EATING.exec(raw)
	return { ...piece, at: offset + word.index, length: word[0].length, name: word[0].toLowerCase() }
}

function blank(text, at, length) {
	return text.slice(0, at) + " ".repeat(length) + text.slice(at + length)
}

/** Move the span's ends inward past spaces, stray marks and filler words. */
function trim(span) {
	for (;;) {
		const inside = span.text.slice(span.start, span.end)
		const first = /^[\s"'!?.~*]*(\S*)/.exec(inside)
		const last = /(\S*?)[\s"'!?.~*]*$/.exec(inside)
		if (inside.trim() === "") {
			span.end = span.start
			return
		}
		const lead = first[0].length - first[1].length
		const tail = inside.length - last.index - last[1].length
		if (lead > 0 || tail > 0) {
			span.start += lead
			span.end = Math.max(span.start, span.end - tail)
		} else if (FILLER.test(first[1]) && !startsAmount(inside)) {
			span.start += first[1].length
		} else if (FILLER.test(last[1])) {
			span.end -= last[1].length
		} else {
			return
		}
	}
}

// `a cup of tea`, `a few chips`: that `a` is an amount, not filler.
function startsAmount(text) {
	const after = /^an?\s+([a-z]+)/i.exec(text)?.[1].toLowerCase()
	return after !== undefined && (UNIT_BY_SPELLING.has(after) || Object.hasOwn(SPELLED, after))
}

function leadingAmount(span) {
	const inside = span.text.slice(span.start, span.end)
	const count = LEADING.exec(inside)
	const rest = count ? inside.slice(count[0].length) : inside.replace(/^an?\s+/i, "")
	const word = /^([a-zµ]+)\b\s*(?:of\b\s*)?/i.exec(rest)
	const unit = word ? (UNIT_BY_SPELLING.get(word[1].toLowerCase()) ?? null) : null
	// `glass of water`, `a cup of tea`, `large pizza` count one; `can opener` is not a can.
	const counted = rest !== inside || /\bof\b|^(?:small|medium|large)\b/i.test(word?.[0] ?? "")
	if (!count && (unit === null || !counted)) return null
	// `2 eggs` has no unit; `200mg` of anything is a dose, and stays one (units.js).
	span.start += inside.length - rest.length + (unit ? word[0].length : 0)
	return { qty: count ? number(count[1] ?? count[2] ?? count[3]) : 1, unit }
}

function trailingAmount(span) {
	const inside = span.text.slice(span.start, span.end)
	const match = TRAILING.exec(inside)
	if (!match) return null
	const unit = match[4] ? UNIT_BY_SPELLING.get(match[4].toLowerCase()) : null
	if (unit === undefined) return null
	span.end = span.start + match.index
	return { qty: number(match[1] ?? match[2] ?? match[3]), unit }
}

const FRACTIONS = { "½": 1 / 2, "¼": 1 / 4, "¾": 3 / 4, "⅓": 1 / 3, "⅔": 2 / 3 }

/** `2`, `1,5`, `1/2`, `1 1/2`, `½`, `two`. */
function number(text) {
	const typed = text.toLowerCase()
	if (Object.hasOwn(SPELLED, typed)) return SPELLED[typed]
	if (FRACTIONS[typed]) return FRACTIONS[typed]
	return typed
		.replace(",", ".")
		.split(/\s+/)
		.map((part) => part.split("/").map(Number))
		.reduce((sum, [top, bottom = 1]) => sum + (bottom === 0 ? 0 : top / bottom), 0)
}

/** `2 eggs` typed where only food is typed → `food: 2 eggs`, so the line says so wherever it is read. */
export function asEaten(body) {
	return EATING.test(body) ? body : `food: ${body}`
}
