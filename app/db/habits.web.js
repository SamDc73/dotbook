import { api } from "../lib/api"
import { noteChange } from "../lib/changes"
import { today } from "../lib/day"

// Web twin of db/habits.js: habits and their ticks, ticks being rows per
// (habit, day) with `by` saying who wrote them. Nothing here ranks them —
// `effectiveTick` in @dotbook/core/habits does, on the screen, exactly as
// natively. The `db` parameter is accepted and ignored. Every mutating call
// ends with noteChange().

export async function habits(_db) {
	const data = await api(`/api/v1/habits?day=${encodeURIComponent(today())}`)
	return data.habits
}

export async function addHabit(_db, { name, unit = null, words = null }) {
	const data = await api("/api/v1/habits", { method: "POST", body: { name, unit, words } })
	noteChange()
	return data.habit
}

// Soft: the ticks stay, so the history is still there if the habit comes back.
export async function removeHabit(_db, id) {
	await api(`/api/v1/habits/${id}`, { method: "DELETE" })
	noteChange()
}

// Undo for removeHabit; its ticks never left.
export async function restoreHabit(_db, id) {
	await api(`/api/v1/habits/${id}/restore`, { method: "POST" })
	noteChange()
}

// The person's answer for a day — `{ value: kept | broken, amount }`, or null to
// clear it, which lets a proposal underneath show again.
export async function setTick(_db, habitId, day, answer) {
	await api("/api/v1/habit-ticks", { method: "POST", body: { habitId, day, ...(answer ?? { value: "clear" }) } })
	noteChange()
}

// Live ticks in a day range, oldest first.
export async function grid(_db, fromDay, toDay) {
	const data = await api(`/api/v1/habits?day=${encodeURIComponent(toDay)}&from=${encodeURIComponent(fromDay)}`)
	return data.ticks
}
