import { api } from "../lib/api"
import { noteChange } from "../lib/changes"
import kv from "../lib/kv"

// Web twin of db/todos.js: same names, same signatures, same shapes. The `db`
// parameter is accepted and ignored; the server holds the rows. Every mutating
// call ends with noteChange().
//
// One assumption the server side must match (CONTRACT NOTE): POST
// /todos/:id/close and /reopen change only the todo's state — the record lines
// (`done: …`, `started: …`) are written here through POST /lines, exactly as
// the native sibling writes them in this layer, so nothing is written twice.

// Every open todo, with what the screen shows beside it: days_late, planned_*,
// started_ts — the server computes them with its own clock, so the `today` the
// native signature carries is accepted and ignored.
export async function openTodos(_db, _today) {
	const data = await api("/api/v1/todos?status=open")
	return data.todos
}

// Done and trashed, newest first.
export async function closedTodos(_db) {
	const data = await api("/api/v1/todos?status=closed")
	return data.todos
}

// What `parseTodo` read from a quick-add line. `dueOn` null = the queue;
// `dueString` set = it repeats; `dueAt` set = it has a time — the server writes
// the plan line that rings for it.
export async function addTodo(_db, { text, dueOn, dueString = null, dueAt = null }) {
	const data = await api("/api/v1/todos", { method: "POST", body: { text, dueOn, dueString, dueAt } })
	noteChange()
	return data.todo
}

// An edit is the quick-add line typed again: text, date, repeat and time together.
export async function updateTodo(_db, todo, { text, dueOn, dueString, dueAt }) {
	await api(`/api/v1/todos/${todo.id}`, { method: "PATCH", body: { text, dueOn, dueString, dueAt } })
	noteChange()
}

// Pulling from the queue onto a day, or pushing back.
export async function setDueOn(_db, id, dueOn) {
	await api(`/api/v1/todos/${id}/due`, { method: "POST", body: { dueOn } })
	noteChange()
}

// Done or trashed — a repeating todo that is done moves on to its next date
// instead. The day still reads as a true record: the server writes an ordinary
// log line for it, marked `source: todo`. Returns that line's id, for undo.
export async function closeTodo(_db, todo, status, _today) {
	const data = await api(`/api/v1/todos/${todo.id}/close`, { method: "POST", body: { status } })
	if ((await activeTodoId()) === todo.id) await setActiveTodo(null)
	noteChange()
	return data.lineId
}

// Undo for closeTodo: the todo as it was, and the line it wrote taken back —
// it did not happen. `todo` is the row before the close: its date and time go
// along, so a repeat that moved on comes back.
export async function reopenTodo(_db, todo, lineId) {
	// The server reopens the todo and takes the closing line back (a soft
	// delete) in one call — the line id says which line that is.
	const body = { lineId, dueOn: todo.due_on, dueAt: todo.planned_start ?? null }
	await api(`/api/v1/todos/${todo.id}/reopen`, { method: "POST", body })
	noteChange()
}

// Scheduling is an ordinary `plan` line linked back to the todo. CONTRACT NOTE:
// the contract's body is `{ text }` alone, but the text carries no date — the
// day the block belongs on travels with it and the server needs one of the two.
export async function scheduleTodo(_db, todo, { day, text }) {
	await api(`/api/v1/todos/${todo.id}/schedule`, { method: "POST", body: { text, day } })
	noteChange()
}

// ------------------------------------------------------------ time attaches itself

// The todo being worked on right now — a person's choice, kept in kv exactly
// where the native sibling keeps it, so a `/timer` started from the log knows
// where its time belongs. Null when none.
const ACTIVE_TODO_KEY = "active-todo"

export function activeTodoId() {
	return kv.getItemAsync(ACTIVE_TODO_KEY)
}

export function setActiveTodo(id) {
	if (id === null) return kv.removeItemAsync(ACTIVE_TODO_KEY)
	return kv.setItemAsync(ACTIVE_TODO_KEY, id)
}

// Called by the native `startTimer` with the new timer row. On web the timer
// endpoint takes `todoId` itself (see timers.web.js), so there is nothing to
// link here.
export function linkTimerToActiveTodo(_db, _entryId, _now) {
	return Promise.resolve()
}

// ------------------------------------------------------------ said in so many words

// Open todos as the intent matcher wants them: id and text, and the date and
// repeat a close needs.
export async function openTodosBrief(db) {
	const todos = await openTodos(db)
	return todos.map((todo) => ({ id: todo.id, text: todo.text, due_on: todo.due_on, due_string: todo.due_string }))
}

// Act on what a line said about a todo (todoIntent in @dotbook/core/parse).
// `todos` is the list the intent's `index` points into; `entryId` is the line
// that said it, when there is one — already written, so only the todo's state
// changes here. CONTRACT NOTE: the started/finished link itself is the
// server's to make from its own reading of the line, as it does for any write.
export async function applyTodoIntent(db, intent, todos, { day, entryId = null }) {
	let todo = todos[intent.index] ?? null
	if (intent.action === "start" && todo === null) {
		// `/todo starting reply to landlord` with nothing open by that name: it is new.
		todo = await addTodo(db, { text: intent.rest, dueOn: day })
	}
	if (intent.action === "start") {
		await setActiveTodo(todo.id)
		// The server links the typed line, or — from `/todo starting …`, with no
		// line yet — writes the `started:` line itself: when time on it begins.
		await api(`/api/v1/todos/${todo.id}/start`, { method: "POST", body: { lineId: entryId } })
		noteChange()
		return todo
	}
	if (intent.action === "later") {
		await setDueOn(db, todo.id, intent.dueOn)
		return todo
	}
	// done / trash: closed without a second line — the one that said it stands
	// for the record, struck (see DoneLine), and carries the time. The server
	// links it, or — from `/todo … done`, with no line — writes the record line.
	const status = intent.action === "done" ? "done" : "trashed"
	await api(`/api/v1/todos/${todo.id}/close`, { method: "POST", body: { status, lineId: entryId } })
	if ((await activeTodoId()) === todo.id) await setActiveTodo(null)
	noteChange()
	return todo
}

// ------------------------------------------------------------------ in the log

// The open todos a day shows at the top of its log: due that day or earlier, so
// a late one keeps surfacing. The server filters with its own clock, so the
// `today` of the native signature is accepted and ignored.
export async function todosForDay(_db, day, _today) {
	const data = await api(`/api/v1/days/${encodeURIComponent(day)}/entries`)
	return data.todos
}

// The rows the Today list renders: open todos first (tagged `kind: "todo"` so
// the list can tell them from lines), then the day's lines as they are.
export function mergeTodosIntoLog(entries, todos) {
	if (todos.length === 0) return entries
	return [...todos.map((todo) => ({ ...todo, kind: "todo" })), ...entries]
}
