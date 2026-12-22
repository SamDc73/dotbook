// What a person can teach about a food, as the `foods` row that holds it.

import { uuidv7 } from "uuidv7"
import { foodKey } from "./words.js"

const SOURCES = ["usda", "barcode", "manual", "none"]
const PER_100 = ["kcal", "protein", "fat", "carbs"]
const MAX_KCAL_PER_100G = 900 // pure fat

/**
 * @param {{ name: string, label?: string, source: string, kcal?: number, protein?: number,
 *           fat?: number, carbs?: number, servingG?: number, barcode?: string }} food
 *   nutrients per 100 g; `source: "none"` says the name is not a food
 * @returns the full row, ready for insertRow / publish; throws on a value that cannot be
 */
export function taughtRow(food, now = Date.now()) {
	const name = typeof food.name === "string" ? foodKey(food.name) : ""
	if (name === "") throw new Error("A food needs a name.")
	if (!SOURCES.includes(food.source)) throw new Error(`A food's source is one of ${SOURCES.join(", ")}.`)
	const eaten = food.source !== "none"
	if (eaten && !(food.kcal >= 0 && food.kcal <= MAX_KCAL_PER_100G)) {
		throw new Error(`A food has 0 to ${MAX_KCAL_PER_100G} kcal per 100 g.`)
	}
	if (food.servingG != null && !(food.servingG > 0)) throw new Error("A serving weighs more than 0 g.")
	const nutrients = PER_100.map((key) => [key, eaten && Number.isFinite(food[key]) ? food[key] : null])
	return {
		id: uuidv7(),
		name,
		label: food.label?.trim() || food.name.trim(),
		...Object.fromEntries(nutrients),
		serving_g: eaten ? (food.servingG ?? null) : null,
		barcode: food.barcode ?? null,
		source: food.source,
		created_at: now,
		deleted_at: null,
	}
}
