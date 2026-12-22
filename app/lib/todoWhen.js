import { shiftDay } from "./day"
import { clock, dayLabel, typedDay } from "./format"

// A todo's "when", both ways round: the one quiet line under it on the Todos
// screen, and the quick-add line that types it again when it is opened to edit.

/**
 * What the line under a todo says, in two parts so lateness can take its own
 * colour: `late` (`yesterday`, `3d late`) and `rest` (`Tomorrow · 5:00 pm`,
 * `↻ every mon`). Each is null when there is nothing to say — a todo due today
 * with no time says nothing at all.
 */
export function whenParts(todo, today) {
	const late = todo.days_late > 0 ? lateLabel(todo.days_late) : null
	const rest = []
	if (todo.due_on !== null && todo.due_on > today) {
		rest.push(todo.due_on === shiftDay(today, 1) ? "Tomorrow" : dayLabel(todo.due_on))
	}
	// A repeat's phrase carries its time already: `every day at 9am`.
	if (todo.due_string) rest.push(`↻ ${todo.due_string}`)
	else if (todo.planned_start) rest.push(clock(todo.planned_start))
	return { late, rest: rest.length > 0 ? rest.join(" · ") : null }
}

/**
 * The quick-add line that reads back to this todo: `call mum fri 5:00 pm`,
 * `water plants every 3 days`, `read old tabs` (the queue: no phrase). The day
 * of its time, when it has one, is the day the phrase names.
 */
export function asTyped(todo, today) {
	if (todo.due_string) return `${todo.text} ${todo.due_string}`
	if (todo.due_on === null) return todo.text
	if (!todo.planned_start) return `${todo.text} ${typedDay(todo.due_on, today)}`
	return `${todo.text} ${typedDay(todo.planned_day, today)} ${clock(todo.planned_start)}`
}

// `yesterday`, `3d late` — the Today log's words (TodoLine).
function lateLabel(daysLate) {
	if (daysLate === 1) return "yesterday"
	return `${daysLate}d late`
}
