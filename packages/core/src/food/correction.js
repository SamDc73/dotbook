// The one field a food is corrected in: `huel black` looks for another food,
// `5000112637922` is a packet's barcode, `250 kcal / 60g` gives the numbers.

import { isBarcode } from "./barcode.js"

const NUMBERS =
	/^(\d+(?:[.,]\d+)?)\s*(?:kcals?|cals?|calories)\b\s*(?:(?:\/|per|in|for)?\s*(\d+(?:[.,]\d+)?)\s*(?:g|ml)\b)?$/i
const DEFAULT_GRAMS = 100

/**
 * @returns {{ kind: "none" } | { kind: "name", name: string } | { kind: "barcode", code: string }
 *   | { kind: "numbers", kcal: number, servingG: number }}  `kcal` per 100 g; the weight given is one of it
 */
export function readCorrection(text) {
	const typed = text.trim()
	if (typed === "") return { kind: "none" }
	const digits = typed.replace(/[\s-]/g, "")
	if (isBarcode(digits)) return { kind: "barcode", code: digits }
	const numbers = NUMBERS.exec(typed)
	if (!numbers) return { kind: "name", name: typed }
	const servingG = numbers[2] ? decimal(numbers[2]) : DEFAULT_GRAMS
	if (servingG === 0) return { kind: "none" }
	return { kind: "numbers", kcal: (decimal(numbers[1]) / servingG) * 100, servingG }
}

function decimal(text) {
	return Number(text.replace(",", "."))
}
