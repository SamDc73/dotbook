// The quick-add grammar, Todoist's way: the todo, and around it when.
//
//   book dentist tmr              → "book dentist", tomorrow
//   tmr book dentist              → the same: the phrase may lead
//   call mum fri 5pm              → "call mum", this Friday, at 5 pm
//   pay rent 12 oct               → "pay rent", 12 October
//   reply to Sam in 3 days        → "reply to Sam", three days on
//   water plants every 3 days     → repeats — done moves it on (repeat.js)
//   stretch every day at 9am      → repeats, at 9 am each time
//   read old tabs queue           → "read old tabs", no date (the queue)
//   buy milk #errands             → "buy milk #errands" — a tag stays in the text
//   buy milk                      → "buy milk", today — it was typed on the day
//
// chrono-node reads the date phrase; this file only insists that it starts or
// ends the text, so a number inside the todo (`buy 3 eggs`) or a month in the
// middle of it (`tickets for may concert`) is not a date. No todo library: the
// grammar is this file and repeat.js.

import * as chrono from "chrono-node"
import { localDay } from "./natural.js"
import { findRepeat, firstDue, nextDue } from "./repeat.js"

// The last word that means "no date, keep it in the queue".
const QUEUE_WORD = /\s+(queue|later)$/i
// Tags typed last — `dentist tmr 10am #health`. The date is looked for in
// front of them, and they go back on the end of the text.
const TRAILING_TAGS = /(?:\s+[#@][\w-]+)+$/

/**
 * @param {string} text  the quick-add line, or what followed `/todo`
 * @param {{ day: string, now?: number, bare?: boolean }} options  the day it was typed on, the clock,
 *   and `bare`: let the whole text be the date (`fri` after "later" — see todoIntent.js)
 * @returns {{ text: string, dueOn: string | null, dueAt: number | null, dueString: string | null, when: string }}
 *   `dueAt` is the moment when a time was given; `dueString` the repeating
 *   phrase (`every mon at 5pm`) when it repeats, as Todoist's `due.string`;
 *   `when` the phrase that set the date ("" when none), for the caller to show.
 */
export function parseTodo(text, { day, now = Date.now(), bare = false }) {
	const whole = text.trim()
	const tags = TRAILING_TAGS.exec(whole)?.[0] ?? ""
	const read = readWhen(whole.slice(0, whole.length - tags.length), day, now, bare)
	return { ...read, text: `${read.text}${tags}`.trim() }
}

// The grammar proper, on the line without its trailing tags.
function readWhen(trimmed, day, now, bare) {
	const queue = QUEUE_WORD.exec(trimmed)
	if (queue) {
		return { text: trimmed.slice(0, queue.index).trim(), dueOn: null, dueAt: null, dueString: null, when: queue[1] }
	}

	const repeat = findRepeat(trimmed)
	if (repeat) {
		const rest = cut(trimmed, repeat.index, repeat.phrase.length)
		// Only a time joins a repeat; a date beside `every mon` means nothing.
		const time = datePhrase(rest, day, now, false)
		const timed = time !== null && time.hour !== null
		const dueOn = firstDue(repeat.rule, day)
		const dueString = timed ? `${repeat.phrase} ${time.text}` : repeat.phrase
		return {
			text: timed ? cut(rest, time.index, time.text.length) : rest,
			dueOn,
			dueAt: timed ? atTime(dueOn, time.hour, time.minute) : null,
			dueString,
			when: dueString,
		}
	}

	const phrase = datePhrase(trimmed, day, now, bare)
	if (phrase) {
		return {
			text: cut(trimmed, phrase.index, phrase.text.length),
			dueOn: phrase.day,
			dueAt: phrase.hour === null ? null : phrase.at,
			dueString: null,
			when: phrase.text,
		}
	}
	return { text: trimmed, dueOn: day, dueAt: null, dueString: null, when: "" }
}

/**
 * Where a repeating todo goes once it is done: its next date, and the moment
 * on it when the phrase carries a time. The rule is read again from the
 * phrase, as Todoist reads `due.string` again.
 * @param {string} dueString  `every mon at 5pm`
 * @param {string} dueOn  YYYY-MM-DD the todo was due
 * @param {string} today  YYYY-MM-DD
 * @returns {{ dueOn: string, dueAt: number | null }}
 */
export function nextTodoDue(dueString, dueOn, today) {
	const repeat = findRepeat(dueString)
	const next = nextDue(repeat.rule, dueOn, today)
	// What is left of the phrase is its time, if it has one: `at 5pm`.
	const time = datePhrase(cut(dueString, repeat.index, repeat.phrase.length), next, Date.now(), true)
	const timed = time !== null && time.hour !== null
	return { dueOn: next, dueAt: timed ? atTime(next, time.hour, time.minute) : null }
}

// A date phrase chrono finds at the end of the text with some text before it
// — the todo — or else at its start with some text after it. `bare` lets the
// phrase be the whole text.
function datePhrase(text, day, now, bare) {
	const results = chrono.casual.parse(text, referenceOn(day, now), { forwardDate: true })
	const last = results.at(-1)
	if (last && (last.index > 0 || bare) && last.index + last.text.length === text.length) {
		return describe(last)
	}
	const first = results[0]
	if (first && first.index === 0 && first.text.length < text.length) {
		return describe(first)
	}
	return null
}

// `hour` is null unless a time was actually typed — chrono fills one in for a
// bare date, and that one means nothing.
function describe(result) {
	const at = result.start.date()
	const timed = result.start.isCertain("hour")
	return {
		index: result.index,
		text: result.text,
		day: localDay(at.getTime()),
		at: at.getTime(),
		hour: timed ? result.start.get("hour") : null,
		minute: timed ? result.start.get("minute") : null,
	}
}

// The text with `length` characters at `index` taken out, spaces closed up.
function cut(text, index, length) {
	return `${text.slice(0, index)} ${text.slice(index + length)}`.replace(/\s+/g, " ").trim()
}

function atTime(day, hour, minute) {
	const [year, month, date] = day.split("-").map(Number)
	return new Date(year, month - 1, date, hour, minute).getTime()
}

// Same convention as natural.js: the clock of `now` on the calendar date `day`.
function referenceOn(day, now) {
	const [year, month, date] = day.split("-").map(Number)
	const clock = new Date(now)
	return new Date(year, month - 1, date, clock.getHours(), clock.getMinutes())
}
