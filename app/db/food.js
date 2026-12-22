import {
	FOODS_FILE,
	foodChoices,
	foodsBetween,
	lookupBarcode,
	refreshFoods,
	taughtFoods as taught,
	taughtRow,
} from "@dotbook/core/food"
import FOODS_ASSET from "@dotbook/core/foods.db"
import { importDatabaseFromAssetAsync, openDatabaseAsync } from "expo-sqlite"
import { adapterFor, insertRow, updateRow } from "./sync"

// Calories and water out of the log's own lines. The reading, the matching and
// the sums are @dotbook/core/food's, so the phone and the server agree; this
// file opens the USDA table the app carries and stores what the person taught.

const BATCH = 50

// Copied out of the app once per build of the table, then kept open.
let opened = null

function usda() {
	opened ??= importDatabaseFromAssetAsync(FOODS_FILE, { assetId: FOODS_ASSET })
		.then(() => openDatabaseAsync(FOODS_FILE))
		.then(adapterFor)
		.catch((error) => {
			// The next read tries again.
			opened = null
			throw error
		})
	return opened
}

/** Every food from `from` to `to` as it counts, the lines read first if they changed. */
export async function foodOn(db, from, to) {
	await readAll(db, { from, to })
	return foodsBetween(adapterFor(db), from, to)
}

/** The whole log, newest day first, a batch at a time: old lines, and all of them after the rules change. */
export function readAllFoods(db) {
	return readAll(db, {})
}

async function readAll(db, days) {
	const foods = await usda()
	while ((await refreshFoods(adapterFor(db), foods, { ...days, limit: BATCH })) === BATCH) {
		// Let the screen draw between batches.
		await new Promise((resolve) => setTimeout(resolve))
	}
}

/** The USDA foods a name could be, best first. */
export async function searchFoods(name) {
	return foodChoices(await usda(), name)
}

/** What a packet's barcode is, or null when nobody has added it. */
export function foodByBarcode(code) {
	return lookupBarcode(code)
}

export function taughtFoods(db) {
	return taught(adapterFor(db))
}

/** From now on `name` means this, in every line that says it. @returns the new row's id */
export async function teachFood(db, food) {
	const row = taughtRow(food)
	await insertRow(db, "foods", row)
	return row.id
}

/** Soft: an older teaching of the same name, or the USDA reading, counts again. */
export function forgetFood(db, id) {
	return updateRow(db, "foods", { id }, { deleted_at: Date.now() })
}

/** Undo for forgetFood. */
export function restoreFood(db, id) {
	return updateRow(db, "foods", { id }, { deleted_at: null })
}
