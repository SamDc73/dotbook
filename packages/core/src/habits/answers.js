// What a habit's days can hold, and what one tap does to them. A day is a tick
// (see ticks.js): `kept` or `broken`, and for a habit that measures something
// an `amount` beside `kept` — the number itself, or for a habit answered in
// words the word's place in its list, counted from 1.
//
// `ticks` is always one habit's days, newest first, null where nothing is known.

const KEPT = { value: "kept", amount: null }
const BROKEN = { value: "broken", amount: null }
const MAX_WORDS = 6

/** @returns {string[] | null} the words a habit is answered in, lowest first */
export function habitWords(habit) {
	return habit.words ? JSON.parse(habit.words) : null
}

/** @returns {"yesno" | "number" | "words"} */
export function habitKind(habit) {
	if (habit.words) return "words"
	return habit.unit === null || habit.unit === undefined ? "yesno" : "number"
}

/** The words as they are stored — trimmed, each once, two to six — or null when they cannot be a scale. */
export function cleanWords(words) {
	const list = [...new Set(words.map((word) => word.replaceAll(",", " ").trim()).filter(Boolean))]
	return list.length >= 2 && list.length <= MAX_WORDS ? list : null
}

/** `30` or `Good` as the amount this habit stores, or null when it is not one of its answers. */
export function amountOf(habit, answer) {
	if (answer === null || answer === undefined || answer === "") return null
	const kind = habitKind(habit)
	if (kind === "yesno") return null
	if (kind === "words") {
		const place = habitWords(habit).findIndex((word) => word.toLowerCase() === String(answer).trim().toLowerCase())
		return place === -1 ? null : place + 1
	}
	const number = Number(answer)
	return Number.isFinite(number) && number > 0 ? number : null
}

/** Whether `amount` is one this habit can hold; null always is. */
export function fitsHabit(habit, amount) {
	if (amount === null) return true
	const kind = habitKind(habit)
	if (kind === "words") return Number.isInteger(amount) && amount >= 1 && amount <= habitWords(habit).length
	return kind === "number" && Number.isFinite(amount) && amount > 0
}

/** The amount as a person says it: `30`, `Good`, or null for a plain yes, a no, or nothing. */
export function amountText(habit, amount) {
	if (amount === null || amount === undefined) return null
	const words = habitWords(habit)
	return words ? (words[amount - 1] ?? null) : String(amount)
}

export function isKept(tick) {
	return tick?.value === "kept"
}

function hasAmount(tick) {
	return isKept(tick) && typeof tick.amount === "number"
}

function amounts(ticks) {
	return ticks.filter(hasAmount).map((tick) => tick.amount)
}

/** The middle one of the last five amounts, or null before there is any. */
export function usualAmount(ticks) {
	const recent = amounts(ticks)
		.slice(0, 5)
		.sort((a, b) => a - b)
	return recent.length === 0 ? null : recent[Math.floor(recent.length / 2)]
}

/**
 * What a tap turns a day into: the new answer, null to clear it, or undefined
 * when the tap only selects the day.
 *
 * Yes/no goes yes → no → unknown. A measured day takes the usual amount when it
 * is empty; once it holds something the first tap selects it, so a stray one
 * loses nothing. A proposal is accepted as it stands.
 */
export function tapAnswer(habit, tick, usual, selected) {
	if (tick?.by === "llm") return { value: tick.value, amount: tick.amount ?? null }
	const kind = habitKind(habit)
	if (kind === "yesno") {
		if (!tick) return KEPT
		return isKept(tick) ? BROKEN : null
	}
	if (!tick) {
		if (usual !== null) return { value: "kept", amount: usual }
		return kind === "words" ? undefined : KEPT
	}
	if (!selected) return undefined
	return kind === "number" && isKept(tick) ? BROKEN : null
}

/** How big a day was against the habit's largest, 0–1; a plain yes sits in between. */
export function daySize(habit, ticks, tick) {
	if (!hasAmount(tick)) return isKept(tick) ? 0.5 : 0
	const words = habitWords(habit)
	if (words) return (tick.amount - 1) / (words.length - 1)
	return Math.min(1, tick.amount / Math.max(...amounts(ticks), tick.amount))
}

/** Where a day's colour sits between the smallest (0) and the biggest (1); a plain yes is full. */
export function dayTone(habit, ticks, tick) {
	if (!isKept(tick)) return 0
	if (!hasAmount(tick)) return 1
	if (habitWords(habit)) return daySize(habit, ticks, tick)
	const all = [...amounts(ticks), tick.amount]
	const low = Math.min(...all)
	const high = Math.max(...all)
	return high === low ? 1 : (tick.amount - low) / (high - low)
}

const REST = 0.35
const LOW = 0.04
const RISE = 0.16
const FALL = 0.62

/**
 * The habit as a water level, 0–1 per day, oldest first. An amount sets the
 * level; a yes lifts it a little, a no lowers it, and an empty day leaves it.
 */
export function waterLevels(habit, ticks) {
	let level = REST
	return [...ticks].reverse().map((tick) => {
		if (hasAmount(tick)) level = Math.max(LOW, daySize(habit, ticks, tick))
		else if (isKept(tick)) level += (1 - level) * RISE
		else if (tick) level = habitKind(habit) === "yesno" ? level * FALL : LOW
		return level
	})
}
