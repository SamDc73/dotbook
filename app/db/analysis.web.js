import { correlations, lagScan, withVsWithout } from "@dotbook/core/analysis"
import { api } from "../lib/api"
import { shiftDay } from "../lib/day"

// Web twin of db/analysis.js: what the trends screen reads for one window of
// days. The server builds the series (server/src/client/trends.js); the
// statistics over them are @dotbook/core/analysis, as on the phone. The `db`
// parameter is accepted and ignored.

const MAX_CORRELATIONS = 10
const MAX_COMPARISONS = 5

// The measures a habit is compared against in "with vs without".
const COMPARED = new Set(["sleep", "HRV", "steps", "screen time", "calories"])

/** The axis: every day from `fromDay` to `toDay`, ascending. */
export function days(fromDay, toDay) {
	const axis = []
	for (let day = fromDay; day <= toDay; day = shiftDay(day, 1)) {
		axis.push(day)
	}
	return axis
}

// The window, its series already built. CONTRACT NOTE: the endpoint takes a
// length, not a range, so the window always ends on the server's today — which
// is where the trends screen ends it too.
export async function windowRows(_db, fromDay, toDay) {
	const n = days(fromDay, toDay).length
	return api(`/api/v1/trends?days=${n}`)
}

/** `{ name, label, raw, bars, format, flag }` each — [] until the window has loaded. */
export function seriesFor(window) {
	return window.series ?? []
}

/** The strongest pairs with a usable r, and the lag at which each is strongest. */
export function correlationRows(series) {
	const byName = Object.fromEntries(series.map((one) => [one.name, one.raw]))
	return correlations(byName)
		.filter((pair) => pair.r !== null)
		.slice(0, MAX_CORRELATIONS)
		.map((pair) => ({ ...pair, best: lagScan(byName[pair.a], byName[pair.b]) }))
}

/** Each habit against each measure, largest change first. */
export function comparisonRows(series) {
	const rows = []
	for (const flag of series.filter((one) => one.flag)) {
		for (const measure of series.filter((one) => COMPARED.has(one.name))) {
			const result = withVsWithout(flag.raw, measure.raw)
			if (result) {
				rows.push({ habit: flag.name, measure: measure.name, ...result })
			}
		}
	}
	return rows.sort((a, b) => Math.abs(b.change) - Math.abs(a.change)).slice(0, MAX_COMPARISONS)
}

/** A value in the unit its series is stored in, as a person reads it. */
export function format(kind, value) {
	if (value === null) {
		return "–"
	}
	if (kind === "minutes") {
		return duration(value)
	}
	if (kind === "seconds") {
		return duration(value / 60)
	}
	if (kind === "fraction") {
		return `${Math.round(value * 100)}%`
	}
	if (kind === "percentValue") {
		return `${rounded(value)}%`
	}
	return String(rounded(value))
}

function duration(minutes) {
	const whole = Math.round(minutes)
	const hours = Math.floor(whole / 60)
	if (hours === 0) return `${whole}m`
	return `${hours}h ${whole % 60}m`
}

function rounded(value) {
	return Number.isInteger(value) ? value : Number(value.toFixed(1))
}
