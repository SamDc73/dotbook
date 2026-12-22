// Measurements → one value a day, the way each metric asked for (`daily`).

const COMBINE = {
	avg: (values) => values.reduce((sum, value) => sum + value, 0) / values.length,
	sum: (values) => values.reduce((sum, value) => sum + value, 0),
	min: (values) => Math.min(...values),
	max: (values) => Math.max(...values),
	last: (values) => values.at(-1),
}

/**
 * @param {object[]} rows  `measurements` rows, oldest first
 * @returns {{ metric: string, source: string, day: string, unit: string|null, value: number|string }[]}
 *   two sources of one metric stay apart: added together they would count twice
 */
export function dailyMeasurements(rows) {
	const groups = groupBy(rows, (row) => `${row.metric}|${row.source}|${row.day}`)
	return [...groups.values()].map((group) => {
		const { metric, source, day, unit, daily } = group.at(-1)
		const values = group.map((row) => row.value).filter((value) => value !== null)
		const value = values.length > 0 ? COMBINE[daily](values) : group.at(-1).text
		return { metric, source, day, unit, value }
	})
}

/**
 * Every numeric metric as a series on `days`, null where nothing was measured.
 * Minutes are written out (`7h 12m`), so their label needs no unit.
 * @returns {{ name: string, label: string, format: "minutes"|"number", raw: (number|null)[] }[]}
 */
export function measurementSeries(days, rows) {
	const numeric = dailyMeasurements(rows).filter((one) => typeof one.value === "number")
	const sources = groupBy(numeric, (one) => one.metric)
	const groups = groupBy(numeric, (one) => `${one.metric}|${one.source}`)
	return [...groups.values()].map((group) => {
		const { metric, source, unit } = group[0]
		const shared = new Set(sources.get(metric).map((one) => one.source)).size > 1
		const name = shared ? `${metric} · ${source}` : metric
		const byDay = new Map(group.map((one) => [one.day, one.value]))
		const inMinutes = unit === "min"
		return {
			name,
			label: unit === null || inMinutes ? name : `${name} (${unit})`,
			format: inMinutes ? "minutes" : "number",
			raw: days.map((day) => byDay.get(day) ?? null),
		}
	})
}

// Map.groupBy, which the phone's JavaScript engine does not have.
function groupBy(rows, keyOf) {
	const groups = new Map()
	for (const row of rows) {
		const key = keyOf(row)
		if (!groups.has(key)) groups.set(key, [])
		groups.get(key).push(row)
	}
	return groups
}
