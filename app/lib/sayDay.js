import { amountText, isKept } from "@dotbook/core/habits"
import { dayLabel } from "./format"

// A habit's day for a screen reader: `Read, Tue 9 Sep, 30 pages`.
export function sayDay(row, back) {
	return `${row.habit.name}, ${dayLabel(row.days[back])}, ${sayAnswer(row, row.ticks[back])}`
}

/** `30 min`, `Good`, `yes`, `no`, `empty`: a day said out loud. */
function sayAnswer({ habit }, tick) {
	if (!tick) return "empty"
	const proposed = tick.by === "llm" ? ", proposed" : ""
	if (!isKept(tick)) return `no${proposed}`
	const text = amountText(habit, tick.amount)
	return `${text === null ? "yes" : `${text} ${habit.unit ?? ""}`.trim()}${proposed}`
}
