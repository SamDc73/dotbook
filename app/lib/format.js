import { differenceInCalendarDays, format, isToday, parseISO } from "date-fns"

// Every human-readable time and duration in the app, through date-fns, so a
// clock reads the same on every screen. Days are "YYYY-MM-DD" strings; instants
// are epoch ms. Clocks are 12-hour — `7:36 am`, `1:05 pm` — and that is also
// what the app writes into a line's text (the stamp, `done:` lines, recurring
// lines), so what you read is what you would have typed. Storage is untouched:
// `ts_start`/`ts_end` are epoch ms, and the parser accepts both forms.

/** `7:36 am`, `1:05 pm` — no leading zero, lowercase, a normal space. */
export function clock(ts) {
	return format(ts, "h:mm aaa")
}

/** A clock as wide as the widest one, so a column of mono times and the text after it line up. */
export function clockColumn(ts) {
	return clock(ts).padStart(8)
}

/** A clock for a wall time given as hour and minute (a reminder's `09:00`, a rule's parts). */
export function clockAt(hour, minute) {
	return clock(new Date(2000, 0, 1, hour, minute))
}

/**
 * The two ends of a range as the pill draws them: the meridiem once when both
 * share it — `8:30` and `10:00 am` — and on each when they differ — `11:30 am`
 * and `1:00 pm`.
 */
export function rangeParts(tsStart, tsEnd) {
	const shared = format(tsStart, "aaa") === format(tsEnd, "aaa")
	return { start: shared ? format(tsStart, "h:mm") : clock(tsStart), end: clock(tsEnd) }
}

/** `8:30 → 10:00 am`, `11:30 am → 1:00 pm` */
export function range(tsStart, tsEnd) {
	const { start, end } = rangeParts(tsStart, tsEnd)
	return `${start} → ${end}`
}

/** `Today`, else `Tue 9 Sep`. */
export function dayLabel(day) {
	const date = parseISO(day)
	return isToday(date) ? "Today" : format(date, "EEE d MMM")
}

/** `Thu` */
export function weekday(day) {
	return format(parseISO(day), "EEE")
}

/**
 * A day the way it is typed into a todo, so opening one to edit it shows a line
 * that reads back to the same day: `today`, `tomorrow`, `fri` within the week,
 * `nov 12` within the year, `oct 28 2026` before today (forward-reading would
 * put a bare past date in next year).
 */
export function typedDay(day, today) {
	const date = parseISO(day)
	const ahead = differenceInCalendarDays(date, parseISO(today))
	if (ahead === 0) return "today"
	if (ahead === 1) return "tomorrow"
	if (ahead > 1 && ahead < 7) return format(date, "EEE").toLowerCase()
	if (ahead >= 7 && ahead < 300) return format(date, "MMM d").toLowerCase()
	return format(date, "MMM d yyyy").toLowerCase()
}

/** `1h 12m`, `45m` */
export function minutesLabel(ms) {
	const minutes = Math.round(ms / 60000)
	const hours = Math.floor(minutes / 60)
	if (hours === 0) return `${minutes}m`
	return `${hours}h ${minutes % 60}m`
}

/** `18:42`, or `1:03:07` once an hour or more is left. A duration, not a clock. */
export function countdown(ms) {
	const totalSeconds = Math.max(0, Math.ceil(ms / 1000))
	const hours = Math.floor(totalSeconds / 3600)
	const minutes = Math.floor((totalSeconds % 3600) / 60)
	const seconds = totalSeconds % 60
	if (hours > 0) return `${hours}:${pad(minutes)}:${pad(seconds)}`
	return `${pad(minutes)}:${pad(seconds)}`
}

function pad(n) {
	return String(n).padStart(2, "0")
}

/** `1,420` — estimates, so whole numbers. */
export function whole(value) {
	return Math.round(value).toLocaleString("en-US")
}

/** `305 kcal` */
export function kcal(value) {
	return `${whole(value)} kcal`
}

/** `55 g`; nothing for a weight nobody knows. */
export function grams(value) {
	return value === null ? null : `${whole(value)} g`
}

/** `P 21 · F 18 · C 40`, in grams; nothing when no part is known. */
export function macros({ protein, fat, carbs }) {
	const parts = [
		["P", protein],
		["F", fat],
		["C", carbs],
	].filter(([, value]) => value !== null && value !== undefined)
	return parts.map(([name, value]) => `${name} ${whole(value)}`).join(" · ")
}

/** `1.5 l`, `500 ml` */
export function litres(ml) {
	return ml >= 1000 ? `${Number((ml / 1000).toFixed(2))} l` : `${whole(ml)} ml`
}
