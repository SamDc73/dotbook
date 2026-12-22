// Todos over HTTP for the web client — the routes the Todos screen calls. Runs
// after the bearer gate, so `auth` and `db` are set; `groupId` is the user's id.
//
// The work is server/src/db/todos.js, the same functions the MCP tools use, so a
// todo closed here writes the same record line the app writes.

import { parseTodo } from "@dotbook/core/parse"
import {
	addTodo,
	closedTodos,
	closeTodo,
	openTodos,
	reopenTodo,
	scheduleTodo,
	setDueOn,
	startTodo,
	updateTodo,
} from "../db/todos.js"
import { today } from "../wallClock.js"

const DAY = /^\d{4}-\d{2}-\d{2}$/
// `closed` is both, as the app's Closed section shows: what you finished and what
// you dropped. Trashed stays queryable on purpose.
const CLOSED = { closed: ["done", "trashed"], done: ["done"], trashed: ["trashed"] }

export function todos(app) {
	// `status=open` (the default) gives the open list; `closed` both closed kinds;
	// `done` or `trashed` one.
	app.get("/api/v1/todos", async (c) => {
		const status = c.req.query("status") ?? "open"
		const db = c.get("db")
		const rows = status === "open" ? await openTodos(db, today()) : await closedTodos(db, CLOSED[status] ?? [])
		return c.json({ todos: rows })
	})

	// A new todo: what the browser's `parseTodo` already read from the line, or —
	// with no `dueOn` — the text alone, parsed here the way `/todo` parses one
	// (`book dentist tmr`, `water plants every 3 days`, `read tabs later`).
	app.post(
		"/api/v1/todos",
		handled(async (c) => {
			const { text, dueOn, dueString = null, dueAt = null } = await body(c)
			const error = quickAddError({ text, dueOn, dueString, dueAt })
			if (error) {
				return c.json({ error }, 400)
			}
			const parsed = dueOn === undefined ? parseTodo(text, { day: today() }) : { text, dueOn, dueString, dueAt }
			const todo = await addTodo(c.get("db"), c.get("auth").user.id, parsed)
			return c.json({ todo }, 201)
		})
	)

	// An edit: the quick-add line typed again, as the browser's `parseTodo` read it.
	app.patch(
		"/api/v1/todos/:id",
		handled(async (c) => {
			const { text, dueOn = null, dueString = null, dueAt = null } = await body(c)
			const error = quickAddError({ text, dueOn, dueString, dueAt })
			if (error) {
				return c.json({ error }, 400)
			}
			await updateTodo(c.get("db"), c.get("auth").user.id, c.req.param("id"), { text, dueOn, dueString, dueAt })
			return c.body(null, 204)
		})
	)

	// Done or trashed. The record line is written as the app writes it; the undo
	// (`reopen`) retracts it from the newest closing link.
	app.post(
		"/api/v1/todos/:id/close",
		handled(async (c) => {
			const { status, lineId } = await body(c)
			if (status !== "done" && status !== "trashed") {
				return c.json({ error: 'expected { status: "done" | "trashed" }' }, 400)
			}
			const userId = c.get("auth").user.id
			const { line } = await closeTodo(c.get("db"), userId, c.req.param("id"), status, Date.now(), lineId ?? null)
			// The record line — undo takes it back.
			return c.json({ lineId: line.id })
		})
	)

	// Undo for a close: open again, and its record line taken back. `lineId` is
	// the line a close returned; without it the newest closing link is used.
	// `dueOn` / `dueAt`: the date and time it had before — a repeat that moved
	// on comes back to them.
	app.post(
		"/api/v1/todos/:id/reopen",
		handled(async (c) => {
			const { lineId, dueOn, dueAt } = await body(c)
			if (dueOn !== undefined && dueOn !== null && !DAY.test(dueOn)) {
				return c.json({ error: "dueOn is YYYY-MM-DD, or null for the queue" }, 400)
			}
			if (dueAt !== undefined && dueAt !== null && !Number.isInteger(dueAt)) {
				return c.json({ error: "dueAt is epoch milliseconds, or null" }, 400)
			}
			const userId = c.get("auth").user.id
			await reopenTodo(c.get("db"), userId, c.req.param("id"), lineId ?? null, Date.now(), { dueOn, dueAt })
			return c.body(null, 204)
		})
	)

	app.post(
		"/api/v1/todos/:id/start",
		handled(async (c) => {
			const { lineId = null } = await c.req.json().catch(() => ({}))
			await startTodo(c.get("db"), c.get("auth").user.id, c.req.param("id"), Date.now(), lineId)
			return c.body(null, 204)
		})
	)

	// Onto a day, or back to the queue with `dueOn: null`.
	app.post(
		"/api/v1/todos/:id/due",
		handled(async (c) => {
			const { dueOn } = await body(c)
			if (dueOn !== null && !DAY.test(dueOn ?? "")) {
				return c.json({ error: "dueOn is YYYY-MM-DD, or null for the queue" }, 400)
			}
			await setDueOn(c.get("db"), c.get("auth").user.id, c.req.param("id"), dueOn)
			return c.body(null, 204)
		})
	)

	// A plan block for the todo: an ordinary plan line linked back to it.
	app.post(
		"/api/v1/todos/:id/schedule",
		handled(async (c) => {
			const { text, day } = await body(c)
			if (typeof text !== "string" || text.trim() === "") {
				return c.json({ error: "expected { text, day? }" }, 400)
			}
			if (day !== undefined && !DAY.test(day)) {
				return c.json({ error: "a day is YYYY-MM-DD" }, 400)
			}
			await scheduleTodo(c.get("db"), c.get("auth").user.id, c.req.param("id"), { day: day ?? today(), text })
			return c.body(null, 204)
		})
	)
}

// A quick-add line as `parseTodo` returns it, checked at the boundary. `dueOn`
// undefined is allowed here — POST then parses the text itself.
function quickAddError({ text, dueOn, dueString, dueAt }) {
	if (typeof text !== "string" || text.trim() === "") {
		return "expected { text, dueOn?, dueString?, dueAt? }"
	}
	if (dueOn !== undefined && dueOn !== null && !DAY.test(dueOn)) {
		return "dueOn is YYYY-MM-DD, or null for the queue"
	}
	if (dueString !== null && (typeof dueString !== "string" || dueString.trim() === "")) {
		return "dueString is the repeating phrase (`every mon`), or null"
	}
	if (dueAt !== null && !Number.isInteger(dueAt)) {
		return "dueAt is epoch milliseconds, or null"
	}
	if (dueAt !== null && dueOn === null) {
		return "a todo in the queue has no time: dueAt needs a dueOn"
	}
	return null
}

// A refusal from a db module is the client's to fix — a stale id, a todo already
// closed — so it answers 4xx with the module's own message. Anything else is a
// real fault and surfaces as a 500 rather than hiding behind a 400.
function handled(fn) {
	return async (c) => {
		try {
			return await fn(c)
		} catch (error) {
			const stale = error.message?.startsWith("No ")
			const closed = error.message?.startsWith('"')
			if (!stale && !closed) {
				throw error
			}
			return c.json({ error: error.message }, stale ? 404 : 409)
		}
	}
}

async function body(c) {
	try {
		return await c.req.json()
	} catch {
		return {}
	}
}
