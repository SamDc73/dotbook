// Food on the server — the same reading of the same lines a phone makes
// (@dotbook/core/food), over the same USDA table. The table is read-only and
// shared by every user; what was read and what was taught are each user's own.

import { Database } from "bun:sqlite"
import { fileURLToPath } from "node:url"
import { foodChoices, foodsBetween, refreshFoods, taughtFoods, taughtRow } from "@dotbook/core/food"
import { publish, publishUpdate } from "../sync/publish.js"
import { adapt } from "./adapter.js"

const FOODS_PATH = fileURLToPath(import.meta.resolve("@dotbook/core/foods.db"))
const foods = adapt(new Database(FOODS_PATH, { readonly: true }))
const BATCH = 50

/** Every food from `from` to `to` as it counts, the lines read first if they changed. */
export async function foodOn(db, from, to) {
	await readAll(db, { from, to })
	return foodsBetween(db, from, to)
}

/** Read the whole log, a batch at a time. */
export function readAllFoods(db) {
	return readAll(db, {})
}

async function readAll(db, days) {
	while ((await refreshFoods(db, foods, { ...days, limit: BATCH })) === BATCH) {
		// bun:sqlite blocks: let the requests waiting go between batches.
		await new Promise((resolve) => setImmediate(resolve))
	}
}

/** The USDA foods a name could be, best first. */
export function searchFoods(name) {
	return foodChoices(foods, name)
}

export { taughtFoods }

/** From now on `name` means this, in every line that says it. @returns the new row */
export async function teachFood(db, groupId, food) {
	const row = taughtRow(food)
	await publish(db, groupId, "foods", [row])
	return row
}

/** Soft: an older teaching of the same name, or the USDA reading, counts again. */
export async function forgetFood(db, groupId, id) {
	const row = await db.get("SELECT * FROM foods WHERE id = ? AND deleted_at IS NULL", [id])
	if (!row) throw new Error(`No taught food with id ${id}.`)
	await publishUpdate(db, groupId, "foods", { id }, { deleted_at: Date.now() })
	return row
}

/** Undo for `forgetFood`. */
export function restoreFood(db, groupId, id) {
	return publishUpdate(db, groupId, "foods", { id }, { deleted_at: null })
}
