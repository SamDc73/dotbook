// A typed name → the USDA foods it could be. Candidates come from SQLite's
// trigram index (typo-tolerant by construction, on the phone and the server
// alike), then the food-sense rules rank them and refuse what is not food.
// The pair won research/foodbench: 97% right first on foods it was never tuned on.

import { usual } from "./portion.js"
import { foodSense } from "./sense.js"
import { expand } from "./synonyms.js"
import { tokens, words } from "./words.js"

// How many candidates reach the rules: deep enough that a short bare word
// still includes its generic entry.
const DEPTH = 200

/**
 * @param {{ all: Function }} foods  the open foods.db, behind the adapter
 * @param {string} name  a food as typed: `brocli`, `2% milk`, `flat white`
 * @param {{ limit?: number, exact?: boolean }} [options]  `exact`: every word must
 *   be in the food's name, no typos — a lookup most lines of a log fail at once
 * @returns {Promise<{ food: object, coverage: number, names: boolean }[]>}  best first, [] for a non-food.
 *   `coverage` is how much of the name was found: 1 is every word, exactly.
 *   `names`: the words are the food's own name, not some words inside a longer one.
 */
export async function searchFoods(foods, name, { limit = 1, exact = false } = {}) {
	const query = expand(name)
	const terms = exact ? tokens(query).map(({ word, stem }) => sharedStart(word, stem)) : words(query)
	const grams = trigrams(terms)
	if (grams.length === 0) return []
	const rows = await foods.all(
		`SELECT f.* FROM foods_fts JOIN foods f ON f.id = foods_fts.rowid
		WHERE foods_fts MATCH ? ORDER BY bm25(foods_fts) LIMIT ${DEPTH}`,
		[grams.join(exact ? " AND " : " OR ")]
	)
	const candidates = rows.map((food) => ({ food }))
	return foodSense(query, candidates)
		.slice(0, limit)
		.map(({ food, coverage, names }) => ({ food: { ...food, portions: JSON.parse(food.portions) }, coverage, names }))
}

/** The foods `name` could be, as choices to teach: one of each weighs `servingG`. */
export async function foodChoices(foods, name, limit = 6) {
	const found = await searchFoods(foods, name, { limit })
	const choices = found.map(({ food }) => ({
		label: plainName(food.name),
		kcal: food.kcal,
		protein: food.protein,
		fat: food.fat,
		carbs: food.carbs,
		servingG: usual(food),
		source: "usda",
	}))
	// Two that differ only in what was not specified read the same: the better match stays.
	return choices.filter((choice, i) => choices.findIndex((one) => one.label === choice.label) === i)
}

/** `Egg, whole, baked, NS as to fat` → `Egg, whole, baked`: USDA's "not (further) specified" says nothing to a person. */
export function plainName(name) {
	return name.replace(/,? \(?(?:NFS|NS as to [^,;)]+)\)?/g, "").trim()
}

/** What a word and its other forms have in common: `berries` and `berry` → `berr`. */
function sharedStart(word, stem) {
	let length = 0
	while (length < stem.length && stem[length] === word[length]) length++
	return stem.endsWith("i") && length > 3 ? word.slice(0, length - 1) : word.slice(0, length)
}

/** Every three letters in a row, quoted for FTS5, each once. */
function trigrams(terms) {
	const grams = new Set()
	for (const term of terms) {
		for (let i = 0; i + 3 <= term.length; i++) grams.add(`"${term.slice(i, i + 3)}"`)
	}
	return [...grams]
}
