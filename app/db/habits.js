import { uuidv7 } from "uuidv7"
import { insertRow, updateRow } from "./sync"

// Habits and their ticks. A tick is a row per (habit, day) with `by` saying who
// wrote it: a person (`manual`) or the classifier (`llm`). Nothing here ranks
// them — `effectiveTick` in @dotbook/core/habits does, so phone and server agree.
// Writes go through insertRow/updateRow (db/sync.js). See V0.1 → feature 6.

export function habits(db) {
	return db.sql`SELECT * FROM habits WHERE deleted_at IS NULL ORDER BY created_at`
}

// Answered yes or no; with a `unit` ('' for none) as a number; with `words`, a
// list lowest first, in those.
export function addHabit(db, { name, unit = null, words = null }) {
	return insertRow(db, "habits", {
		id: uuidv7(),
		name: name.trim(),
		unit,
		words: words && JSON.stringify(words),
		created_at: Date.now(),
		deleted_at: null,
	})
}

// Soft: the ticks stay, so the history is still there if the habit comes back.
export function removeHabit(db, id) {
	return updateRow(db, "habits", { id }, { deleted_at: Date.now() })
}

// Undo for removeHabit; its ticks never left.
export function restoreHabit(db, id) {
	return updateRow(db, "habits", { id }, { deleted_at: null })
}

// The person's answer for a day — `{ value: kept | broken, amount }`, or null to
// clear it. It wins over any proposal for as long as it exists. The new row goes
// in before the old ones retire, so no reader finds the day empty in between.
export async function setTick(db, habitId, day, answer) {
	const mine = await db.sql`SELECT id FROM habit_ticks
		WHERE habit_id = ${habitId} AND day = ${day} AND by = 'manual' AND deleted_at IS NULL`
	if (answer !== null) {
		await insertRow(db, "habit_ticks", {
			id: uuidv7(),
			habit_id: habitId,
			day,
			value: answer.value,
			amount: answer.amount,
			by: "manual",
			model: null,
			prompt_version: null,
			reasoning: null,
			created_at: Date.now(),
			deleted_at: null,
		})
	}
	for (const { id } of mine) {
		await updateRow(db, "habit_ticks", { id }, { deleted_at: Date.now() })
	}
}

// Live ticks in a day range, oldest first.
export function grid(db, fromDay, toDay) {
	return db.sql`SELECT habit_id, day, value, amount, by, reasoning, created_at FROM habit_ticks
		WHERE day BETWEEN ${fromDay} AND ${toDay} AND deleted_at IS NULL
		ORDER BY created_at`
}
