// Words as the food matcher compares them: lower-case letters, stemmed
// (`eggs` → `egg`), function words dropped — `fish and chips` is fish, chips.

import { stemmer } from "stemmer"

const FUNCTION_WORDS = new Set(["and", "with", "of", "the", "a", "an", "in", "on", "or", "some", "to"])

export function words(text) {
	return text.toLowerCase().match(/[a-z]+/g) ?? []
}

/** @returns {{ word: string, stem: string }[]} */
export function tokens(text) {
	return words(text)
		.filter((word) => !FUNCTION_WORDS.has(word))
		.map((word) => ({ word, stem: stemmer(word) }))
}

/** What a food is remembered under: `Eggs`, `egg` and `the eggs` are one name. */
export function foodKey(name) {
	const stems = tokens(name).map((token) => token.stem)
	return stems.length > 0 ? stems.join(" ") : name.trim().toLowerCase()
}
