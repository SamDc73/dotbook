// How much a typed amount weighs. The food's own portions answer first
// ("1 egg" 50 g, "1 cup" 163 g of rice), then the unit's usual weight, then —
// for an amount nobody typed — what USDA assumes when a person does not say.

import { unitInfo } from "./units.js"
import { tokens } from "./words.js"

const UNSAID = "Quantity not specified"
// When a food lists no usual amount: a serving, not a pound of it.
const PLAIN_SERVING = 100
// `a bottle of` a taught food is one of it, whatever bottles usually hold.
const CONTAINERS = new Set(["bottle", "can", "shot"])

/**
 * @param {number|null} qty
 * @param {string|null} unit  canonical (units.js)
 * @param {{ name: string, portions: [string, number][] }} food
 * @returns {number} grams
 */
export function gramsOf(qty, unit, food) {
	const count = qty ?? 1
	const weight = unit === null ? null : unitInfo(unit)
	if (weight && !weight.portion && weight.grams !== null) return count * weight.grams
	if (weight?.portion) {
		const own = named(food, weight.portion)
		if (own !== null) return count * own
		const cup = weight.cups ? named(food, "cup") : null
		if (cup !== null) return count * weight.cups * cup
		if (weight.grams !== null) return count * weight.grams
	}
	if (qty !== null && unit === null) return count * eachWeighs(food)
	return count * usual(food)
}

/** The same for a food the person taught, which knows only what one of it weighs. */
export function gramsOfServing(qty, unit, servingG) {
	const weight = unit === null ? null : unitInfo(unit)
	const measured = weight && weight.grams !== null && (!weight.portion || weight.volume) && !CONTAINERS.has(unit)
	return (qty ?? 1) * (measured ? weight.grams : (servingG ?? PLAIN_SERVING))
}

/** The first portion that is one of `pattern`'s words: `1 cup`, `1 medium or regular slice`. */
function named(food, pattern) {
	for (const word of pattern.split("|")) {
		const found = one(food).find(([what]) => new RegExp(`^(?:(?:${SIZES}) )*(?:${word})s?\\b`, "i").test(what))
		if (found) return found[1]
	}
	return null
}

// `3 eggs`: one of the food itself — the portion that carries its name — else a
// middling one, else a piece.
function eachWeighs(food) {
	const own = new Set(tokens(food.name).map((token) => token.stem))
	const portions = one(food)
	const whole = portions.filter(([what]) => {
		const words = tokens(what.replace(/[,(].*$/, "").replace(new RegExp(`\\b(?:${SIZES})\\b`, "gi"), ""))
		return words.length > 0 && words.every((token) => own.has(token.stem) || token.stem === "fruit")
	})
	const itself = whole.find(([what]) => /^(?:medium|regular)\b/i.test(what)) ?? whole[0]
	const middling = portions.find(([what]) => /^(?:medium|regular|large|whole)\b(?!.*\b(?:cup|slice)\b)/i.test(what))
	const piece = portions.find(([what]) => /^(?:piece|item|unit|each|serving|sandwich|bar)\b/i.test(what))
	return (itself ?? middling ?? piece)?.[1] ?? usual(food)
}

/** What a person usually has when they do not say. */
export function usual(food) {
	const unsaid = food.portions.find(([what]) => what === UNSAID)
	if (unsaid) return unsaid[1]
	const serving = named(food, "serving|medium|large|item|piece|bar")
	return serving ?? PLAIN_SERVING
}

/** The portions of exactly one, without the `1`. */
function one(food) {
	return food.portions.filter(([what]) => what.startsWith("1 ")).map(([what, grams]) => [what.slice(2), grams])
}

const SIZES = "small|medium|large|regular|thin|thick|whole|miniature|extra-large|individual"
