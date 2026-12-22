// The web client's habits API — the HTTP half of what app/db/habits.js and the
// habits screen do on a device. Reads are plain SQL against this user's
// replica; every write goes through publish/publishUpdate (../sync/publish.js),
// so the phone, the web app, and the server agree on every habit and tick.
//
// The habits read hands back the window's tick rows exactly as app/db/habits.js
// `grid` reads them; the screen resolves the tick that counts itself
// (`effectiveTick` from @dotbook/core/habits), on the phone and in the browser.

import { cleanWords, fitsHabit } from "@dotbook/core/habits"
import { addHabit, liveHabit, removeHabit, setTick } from "../db/habits.js"
import { publishUpdate } from "../sync/publish.js"
import { shiftDay, today } from "../wallClock.js"

// Four weeks of cells, as the habits screen lays them out; older days scroll off.
const DAYS = 28

const DAY = /^\d{4}-\d{2}-\d{2}$/

/** What the client sends to wipe a day back to unknown. */
const CLEAR = "clear"

export function habits(app) {
	app.get("/api/v1/habits", async (c) => {
		const day = dayOf(c)
		if (day === null) {
			return c.json({ error: "day is 'YYYY-MM-DD'" }, 400)
		}
		const db = c.get("db")
		// app/db/habits.js `grid`'s query, over the window the screen asks for.
		const fromDay = c.req.query("from") ?? shiftDay(day, 1 - DAYS)
		if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDay)) {
			return c.json({ error: "from is 'YYYY-MM-DD'" }, 400)
		}
		const [list, history] = await Promise.all([
			db.all("SELECT * FROM habits WHERE deleted_at IS NULL ORDER BY created_at"),
			db.all(
				`SELECT habit_id, day, value, amount, by, reasoning, created_at FROM habit_ticks
				WHERE day BETWEEN ? AND ? AND deleted_at IS NULL
				ORDER BY created_at`,
				[fromDay, day]
			),
		])
		return c.json({ habits: list, ticks: history })
	})

	app.post("/api/v1/habits", async (c) => {
		const { name, unit = null, words = null } = await body(c)
		const scale = isWords(words) ? cleanWords(words) : null
		if (!isName(name) || !(unit === null || typeof unit === "string") || (words !== null && scale === null)) {
			return c.json({ error: "expected { name, unit?: string, words?: 2 to 6 strings }" }, 400)
		}
		const { db, groupId } = mine(c)
		const habit = await addHabit(db, groupId, { name, unit: scale ? null : unit?.trim(), words: scale })
		return c.json({ habit }, 201)
	})

	app.patch("/api/v1/habits/:id", async (c) => {
		const { name } = await body(c)
		if (!isName(name)) {
			return c.json({ error: "expected { name }" }, 400)
		}
		const { db, groupId } = mine(c)
		const id = c.req.param("id")
		if (!(await liveRow(db, id))) {
			return c.json({ error: `no habit with id ${id}` }, 404)
		}
		await publishUpdate(db, groupId, "habits", { id }, { name: name.trim() })
		return c.body(null, 204)
	})

	// Soft: the ticks stay, so the history is there if the habit comes back.
	app.delete("/api/v1/habits/:id", async (c) => {
		const { db, groupId } = mine(c)
		const id = c.req.param("id")
		if (!(await liveRow(db, id))) {
			return c.json({ error: `no habit with id ${id}` }, 404)
		}
		await removeHabit(db, groupId, id)
		return c.body(null, 204)
	})

	// Undo for the delete — the row still exists, soft-deleted.
	app.post("/api/v1/habits/:id/restore", async (c) => {
		const { db, groupId } = mine(c)
		const id = c.req.param("id")
		if (!(await db.get("SELECT 1 FROM habits WHERE id = ?", [id]))) {
			return c.json({ error: `no habit with id ${id}` }, 404)
		}
		await publishUpdate(db, groupId, "habits", { id }, { deleted_at: null })
		return c.body(null, 204)
	})

	// The person's answer for one habit on one day. `clear` retires their
	// earlier ticks for the day, so a proposal underneath can show again.
	app.post("/api/v1/habit-ticks", async (c) => {
		const { habitId, day, value, amount = null } = await body(c)
		if (typeof habitId !== "string" || !DAY.test(day ?? "") || !["kept", "broken", CLEAR].includes(value)) {
			return c.json({ error: "expected { habitId, day: 'YYYY-MM-DD', value: 'kept' | 'broken' | 'clear' }" }, 400)
		}
		const { db, groupId } = mine(c)
		if (!(await liveRow(db, habitId))) {
			return c.json({ error: `no habit with id ${habitId}` }, 404)
		}
		if (!fitsHabit(await liveHabit(db, habitId), amount)) {
			return c.json({ error: "amount is not an answer to this habit" }, 400)
		}
		await setTick(db, groupId, habitId, day, value === CLEAR ? null : { value, amount })
		return c.body(null, 204)
	})
}

/** The auth'd caller's database and sync group. */
function mine(c) {
	return { db: c.get("db"), groupId: c.get("auth").user.id }
}

async function body(c) {
	return c.req.json().catch(() => ({}))
}

/** The `day` query parameter, or null when it is there but malformed. */
function dayOf(c) {
	const day = c.req.query("day")
	if (day === undefined || day === null || day === "") {
		return today()
	}
	return DAY.test(day) ? day : null
}

function isName(name) {
	return typeof name === "string" && name.trim() !== ""
}

function isWords(words) {
	return Array.isArray(words) && words.every((word) => typeof word === "string")
}

async function liveRow(db, id) {
	return db.get("SELECT 1 FROM habits WHERE id = ? AND deleted_at IS NULL", [id])
}
