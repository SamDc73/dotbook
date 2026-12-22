// `every …` — the recurring phrases a todo understands, Todoist's own:
//
//   every day · every 3 days · every other day · daily
//   every weekday · every weekend
//   every week · every 2 weeks · every mon · every mon, wed and fri · weekly
//   every month · every 15th · monthly
//   every year · yearly · annually
//
// The phrase is kept as typed — it is the todo's `due_string`, as in Todoist —
// and read again whenever the next date is needed, so no rule is stored beside
// it. rrule-es expands it on calendar days in UTC, so a phone and the server
// agree whatever zone each runs in. The time of day is not part of the rule:
// parseTodo reads it.

import RRule, { Frequency, Weekday } from "rrule-es"

// Longest spelling first, so `monday` is not read as `mon` + `day`.
const DAY_CODES = {
	monday: "MO",
	mon: "MO",
	tuesday: "TU",
	tues: "TU",
	tue: "TU",
	wednesday: "WE",
	weds: "WE",
	wed: "WE",
	thursday: "TH",
	thurs: "TH",
	thur: "TH",
	thu: "TH",
	friday: "FR",
	fri: "FR",
	saturday: "SA",
	sat: "SA",
	sunday: "SU",
	sun: "SU",
}
const DAY_NAME = Object.keys(DAY_CODES).join("|")
const DAY_LIST = `(?:${DAY_NAME})s?(?:\\s*(?:,|and|&)\\s*(?:${DAY_NAME})s?)*`
const ONE_DAY = new RegExp(`(${DAY_NAME})s?`, "gi")

// `every` + an optional `other` or count + what repeats. Anywhere in the text:
// it is specific enough that `read every chapter` is left alone.
const EVERY = new RegExp(
	`(?:^|\\s)(every\\s+(?:(other)\\s+|(\\d+)\\s+)?(?:(day|week|month|year)s?|(weekday|weekend)s?|(${DAY_LIST})|(\\d{1,2})(?:st|nd|rd|th)))(?!\\w)`,
	"i"
)
// The one-word forms only at the very end: `weekly review` is a todo's name.
const ADVERB = /(?:^|\s)(daily|weekly|monthly|yearly|annually)$/i

const UNIT_FREQ = { day: Frequency.DAILY, week: Frequency.WEEKLY, month: Frequency.MONTHLY, year: Frequency.YEARLY }
const ADVERB_FREQ = {
	daily: Frequency.DAILY,
	weekly: Frequency.WEEKLY,
	monthly: Frequency.MONTHLY,
	yearly: Frequency.YEARLY,
	annually: Frequency.YEARLY,
}
const WORKWEEK = [Weekday.MO, Weekday.TU, Weekday.WE, Weekday.TH, Weekday.FR]
const WEEKEND = [Weekday.SA, Weekday.SU]

/**
 * The recurring phrase in `text`, if there is one.
 * @param {string} text
 * @returns {{ phrase: string, index: number, rule: object } | null}
 *   `index` is where the phrase starts in `text`; `rule` is what `firstDue` and
 *   `nextDue` expand.
 */
export function findRepeat(text) {
	const every = EVERY.exec(text)
	if (every) {
		const rule = ruleOf(every)
		if (rule) return { phrase: every[1], index: every.index + every[0].indexOf(every[1]), rule }
	}
	const adverb = ADVERB.exec(text)
	if (adverb) {
		const rule = { freq: ADVERB_FREQ[adverb[1].toLowerCase()], interval: 1 }
		return { phrase: adverb[1], index: adverb.index + adverb[0].indexOf(adverb[1]), rule }
	}
	return null
}

function ruleOf(match) {
	const [, , other, count, unit, span, days, dayOfMonth] = match
	const interval = other ? 2 : Number(count ?? 1)
	if (interval < 1) return null
	if (unit) return { freq: UNIT_FREQ[unit.toLowerCase()], interval }
	if (span) {
		return { freq: Frequency.WEEKLY, interval, byDay: span.toLowerCase().startsWith("weekday") ? WORKWEEK : WEEKEND }
	}
	if (days) {
		const codes = [...days.matchAll(ONE_DAY)].map((name) => DAY_CODES[name[1].toLowerCase()])
		return { freq: Frequency.WEEKLY, interval, byDay: codes.map((code) => Weekday[code]) }
	}
	const date = Number(dayOfMonth)
	if (date < 1 || date > 31) return null
	return { freq: Frequency.MONTHLY, interval, byMonthDay: [date] }
}

/**
 * The first day on or after `day` the rule falls on — a new todo's due date.
 * Counted without the interval, so `every other mon` typed on a Sunday is due
 * the next day, not in eight; the interval counts from that first date on.
 * @param {object} rule  from `findRepeat`
 * @param {string} day  YYYY-MM-DD
 */
export function firstDue(rule, day) {
	const found = expand({ ...rule, interval: 1 }, day).after(utc(day), { inclusive: true })
	return dayOf(found)
}

/**
 * The next due date once a repeating todo is done: the first occurrence after
 * its due date, or after today when that is later — finished early, it moves to
 * the next one; finished late, missed occurrences are skipped, never stacked.
 * Counted from the due date, so `every 3 days` keeps its rhythm.
 * @param {object} rule  from `findRepeat`
 * @param {string} dueOn  YYYY-MM-DD the todo was due
 * @param {string} today  YYYY-MM-DD
 */
export function nextDue(rule, dueOn, today) {
	const from = dueOn > today ? dueOn : today
	return dayOf(expand(rule, dueOn).after(utc(from)))
}

// Strict: the start day is the anchor the interval counts from, not an
// occurrence in its own right (unlike the RFC default).
function expand(rule, startDay) {
	return RRule.strict({ ...rule, dtStart: utc(startDay), tzid: "UTC" })
}

function utc(day) {
	const [year, month, date] = day.split("-").map(Number)
	return new Date(Date.UTC(year, month - 1, date))
}

function dayOf(date) {
	return date.toISOString().slice(0, 10)
}
