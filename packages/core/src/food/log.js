// The log's foods: read out of the lines into `entry_foods`, then read back
// with what the person taught laid over them. Runs the same on the phone and
// the server, so both count one line as the same calories.

import { parseLineTime } from "../parse/index.js"
import { applyDeviation } from "../templates/index.js"
import { isMeal } from "./extract.js"
import { gramsOfServing } from "./portion.js"
import { readFoods } from "./read.js"
import { plainName, searchFoods } from "./search.js"
import { READING_VERSION } from "./version.js"
import { foodKey } from "./words.js"

// Lines no person wrote, and the record a closed todo leaves (`done: buy eggs`).
const NOT_READ = "'import:ringconn', 'android:usagestats', 'ext:firefox', 'todo'"
const READING = "? || '|' || e.text || coalesce(u.snapshot, '') || coalesce(u.deviation, '')"
const ALWAYS = { from: "0000-00-00", to: "9999-99-99" }

/**
 * Read the lines not read yet, newest day first: new ones, edited ones, and
 * every old one after the rules change.
 * @param {import("../sync/index.js").SyncDb} db
 * @param {{ all: Function }} foods  the open foods.db
 * @param {{ from?: string, to?: string, limit?: number }} [options]  days, inclusive
 * @returns {Promise<number>} how many lines were read; less than `limit` means none are left
 */
export async function refreshFoods(db, foods, { from = ALWAYS.from, to = ALWAYS.to, limit = 50 } = {}) {
	const lines = await db.all(
		`SELECT e.id, e.day, e.text, u.snapshot, u.deviation, coalesce(t.name, '') AS template, ${READING} AS reading
		FROM entries e
		LEFT JOIN template_uses u ON u.entry_id = e.id
		LEFT JOIN templates t ON t.id = u.template_id
		LEFT JOIN food_readings r ON r.entry_id = e.id
		WHERE e.kind = 'log' AND e.deleted_at IS NULL AND e.source NOT IN (${NOT_READ})
			AND e.day BETWEEN ? AND ? AND (r.reading IS NULL OR r.reading <> ${READING})
		ORDER BY e.day DESC LIMIT ?`,
		[READING_VERSION, from, to, READING_VERSION, limit]
	)
	const search = remembering(searchFoods)
	const read = []
	for (const line of lines) read.push({ line, pieces: await readLine(foods, line, search) })
	if (read.length === 0) return 0
	await db.transaction(async () => {
		for (const { line, pieces } of read) await store(db, line, pieces)
	})
	return read.length
}

/** The body's own foods, then the items of the template it used. */
async function readLine(foods, line, search) {
	const { body } = parseLineTime(line.text, line.day)
	if (line.snapshot === null) return readFoods(foods, body, { search })
	// The template's name stands for its items; read as words too it would count twice.
	// A use can be here without its template (it never synced): no name to blank then.
	const at = body.toLowerCase().indexOf(line.template.toLowerCase())
	const rest =
		at === -1 ? body : body.slice(0, at) + " ".repeat(line.template.length) + body.slice(at + line.template.length)
	const pieces = await readFoods(foods, rest, { search })
	const items = applyDeviation(JSON.parse(line.snapshot), line.deviation && JSON.parse(line.deviation))
	for (const item of items) {
		const inside = await readFoods(foods, item, { eating: isMeal(line.template), search })
		pieces.push(...inside.map((piece) => ({ ...piece, at: null, length: null })))
	}
	return pieces
}

async function store(db, line, pieces) {
	await db.run("DELETE FROM entry_foods WHERE entry_id = ?", [line.id])
	for (const [n, { at, length, name, qty, unit, typedKcal, unsure, food, grams }] of pieces.entries()) {
		const per100 = [food?.kcal, food?.protein, food?.fat, food?.carbs].map((value) => value ?? null)
		await db.run(
			`INSERT INTO entry_foods (entry_id, n, at, length, name, qty, unit, typed_kcal, unsure, label, grams, kcal, protein, fat, carbs)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			[
				line.id,
				n,
				at,
				length,
				name,
				qty,
				unit,
				typedKcal,
				unsure && !food ? 1 : 0,
				food?.name ?? null,
				grams,
				...per100,
			]
		)
	}
	await db.run("INSERT OR REPLACE INTO food_readings (entry_id, reading) VALUES (?, ?)", [line.id, line.reading])
}

/** The same word on fifty lines is looked up once. */
function remembering(search) {
	const answers = new Map()
	return (foods, name, options) => {
		const key = `${options.exact}|${name}`
		if (!answers.has(key)) answers.set(key, search(foods, name, options))
		return answers.get(key)
	}
}

/** The foods the person taught, newest first. */
export function taughtFoods(db) {
	return db.all("SELECT * FROM foods WHERE deleted_at IS NULL ORDER BY created_at DESC, id DESC")
}

/**
 * Every food eaten from `from` to `to`, in the log's order, as it counts:
 * `{ entryId, n, day, at, length, name, label, grams, kcal, protein, fat, carbs, waterMl, source }`.
 * `source` is `usda`, or who taught it; `typed` when the line gave its own calories;
 * `unknown` (no calories) for something eaten that nobody has named yet.
 */
export async function foodsBetween(db, from, to) {
	const taught = new Map()
	for (const food of (await taughtFoods(db)).reverse()) taught.set(food.name, food)
	const rows = await db.all(
		`SELECT f.*, e.day FROM entry_foods f JOIN entries e ON e.id = f.entry_id
		WHERE e.kind = 'log' AND e.deleted_at IS NULL AND e.day BETWEEN ? AND ?
		ORDER BY e.day, e.ts_start IS NULL, e.ts_start, e.seq, e.id, f.n`,
		[from, to]
	)
	return rows.map((row) => counted(row, taught.get(foodKey(row.name)))).filter((item) => item !== null)
}

function counted(row, mine) {
	const isFood = mine ? mine.source !== "none" : row.label !== null || row.typed_kcal !== null || row.unsure === 1
	if (!isFood) return null
	const per100 = mine ?? row
	const grams = mine ? gramsOfServing(row.qty, row.unit, mine.serving_g) : row.grams
	const share = (value) => (value === null || grams === null ? null : (value * grams) / 100)
	const label = mine?.label ?? (row.label === null ? row.name : plainName(row.label))
	const kcal = row.typed_kcal ?? share(per100.kcal)
	return {
		entryId: row.entry_id,
		n: row.n,
		day: row.day,
		at: row.at,
		length: row.length,
		name: row.name,
		label,
		grams,
		kcal,
		protein: share(per100.protein),
		fat: share(per100.fat),
		carbs: share(per100.carbs),
		waterMl: /^water\b/i.test(label) && kcal === 0 ? grams : 0,
		source: sourceOf(row, mine),
	}
}

function sourceOf(row, mine) {
	if (row.typed_kcal !== null) return "typed"
	if (mine) return mine.source
	return row.label === null ? "unknown" : "usda"
}
