// The one field a food is corrected in: `huel black` looks for another food,
// `5000112637922` is a packet's barcode, `250 kcal / 60g` gives the numbers.

import { isBarcode } from "./barcode.js"
import { UNIT_BY_SPELLING } from "./units.js"

const NUMBERS =
	/^(\d+(?:[.,]\d+)?)\s*(?:kcals?|cals?|calories)\b\s*(?:(?:\/|per|in|for)?\s*(\d+(?:[.,]\d+)?)\s*(?:g|ml)\b)?$/i
// `120g`, `2 slices`, `3`: how much, not what.
const AMOUNT = /^\d+(?:[.,]\d+)?\s*(\p{L}*)$/u
const DEFAULT_GRAMS = 100

/**
 * @returns {{ kind: "none" } | { kind: "amount" } | { kind: "name", name: string } | { kind: "barcode", code: string }
 *   | { kind: "numbers", kcal: number, servingG: number }}  `kcal` per 100 g; the weight given is one of it
 */
export function readCorrection(text) {
	const typed = text.trim()
	if (typed === "") return { kind: "none" }
	const digits = typed.replace(/[\s-]/g, "")
	if (isBarcode(digits)) return { kind: "barcode", code: digits }
	const numbers = NUMBERS.exec(typed)
	if (!numbers) return isAmount(typed) ? { kind: "amount" } : { kind: "name", name: typed }
	const servingG = numbers[2] ? decimal(numbers[2]) : DEFAULT_GRAMS
	if (servingG === 0) return { kind: "none" }
	return { kind: "numbers", kcal: (decimal(numbers[1]) / servingG) * 100, servingG }
}

function isAmount(typed) {
	const amount = AMOUNT.exec(typed)
	return amount !== null && (amount[1] === "" || UNIT_BY_SPELLING.has(amount[1].toLowerCase()))
}

function decimal(text) {
	return Number(text.replace(",", "."))
}
