// Someone else's rows → measurements, by the schema they came with:
//
//   { time: "Date", metrics: { steps: "Steps", sleep: { from: "Asleep", unit: "min" } } }
//
// One row of theirs becomes one measurement per metric. Without a schema the
// rows are measurements already: { metric, time, value, unit }.

import { TZDate, tz } from "@date-fns/tz"
import { format, isValid, parse } from "date-fns"
import Papa from "papaparse"
import parseDuration from "parse-duration"

/** How a day of many readings becomes one number. */
export const DAILY = ["avg", "sum", "min", "max", "last"]
const TYPES = ["auto", "number", "duration", "text"]
// Both are part of a synced row's key, which is joined with `|` (sync/tables.js).
const NAME = /^[^|]{1,64}$/
const DATE = /^\d{4}-\d{2}-\d{2}$/
const ZONED = /^\d{4}-\d{2}-\d{2}[T ].*(?:Z|[+-]\d{2}:?\d{2})$/
const NAIVE = /^(\d{4}-\d{2}-\d{2})[T ](\d{1,2}):(\d{2})(?::(\d{2}))?/
// Epoch seconds until the year 5138; anything larger is milliseconds.
const MS_FROM = 1e11
const NUMBER = /^[+-]?\d+(?:\.\d+)?$/
const PLAIN = { time: "time" }

/** The data cannot be read as described; the message says what to change. */
export class SchemaError extends Error {}

/**
 * @param {object} data
 * @param {string} data.source  who recorded it: `my-watch`
 * @param {string} data.timezone  the zone of dates and of times that carry none
 * @param {object[]} [data.rows]
 * @param {string} [data.csv]  the same as a CSV file, header first
 * @param {{ time: string, timeFormat?: string, metrics: Record<string, string | object> }} [data.schema]
 *   `metrics`: our name → their column, or `{ from, unit, type, daily }`; `timeFormat`: date-fns tokens
 * @returns {{ rows: object[], skipped: number }}  rows for the `measurements` table, one per
 *   metric, source and moment (the last one wins); `skipped` counts empty or unreadable values
 */
export function readMeasurements({ source, timezone, rows, csv, schema }) {
	if (!isName(source)) throw new SchemaError("source is a name of up to 64 characters, without |")
	if (!isZone(timezone)) throw new SchemaError(`unknown timezone ${timezone}`)
	const records = csv === undefined ? rows : fromCsv(csv)
	if (!Array.isArray(records)) throw new SchemaError('expected rows: [ … ] or csv: "…"')
	const metrics = schema ? metricsOf(schema) : null

	const found = new Map()
	let skipped = 0
	for (const record of records) {
		const moment = readTime(record?.[(schema ?? PLAIN).time], timezone, schema?.timeFormat)
		for (const metric of metrics ?? [plainMetric(record)]) {
			const reading = moment && readValue(record[metric.from], metric.type)
			if (!reading) {
				skipped++
				continue
			}
			const { name, unit, daily } = metric
			found.set(`${name}|${moment.ts}`, { metric: name, source, ...moment, ...reading, unit, daily })
		}
	}
	return { rows: [...found.values()], skipped }
}

function fromCsv(csv) {
	if (typeof csv !== "string") throw new SchemaError("csv is the file's text")
	return Papa.parse(csv.replace(/^\uFEFF/, "").trim(), { header: true, skipEmptyLines: true }).data
}

function metricsOf(schema) {
	const { time, metrics } = schema
	if (typeof time !== "string") throw new SchemaError("schema.time names the column holding the date or time")
	if (typeof metrics !== "object" || metrics === null || Object.keys(metrics).length === 0) {
		throw new SchemaError('schema.metrics maps a name to a column: { "steps": "Steps" }')
	}
	return Object.entries(metrics).map(([name, column]) =>
		metricOf(name, typeof column === "string" ? { from: column } : (column ?? {}))
	)
}

function plainMetric(record) {
	return metricOf(record?.metric, { ...record, from: "value" })
}

function metricOf(name, { from, unit = null, type = "auto", daily = "avg" }) {
	if (!isName(name)) throw new SchemaError("a metric's name is up to 64 characters, without |")
	if (typeof from !== "string") throw new SchemaError(`${name}: from names its column`)
	if (unit !== null && typeof unit !== "string") throw new SchemaError(`${name}: unit is text`)
	if (!TYPES.includes(type)) throw new SchemaError(`${name}: type is one of ${TYPES.join(", ")}`)
	if (!DAILY.includes(daily)) throw new SchemaError(`${name}: daily is one of ${DAILY.join(", ")}`)
	return { name: name.trim(), from, type, daily, unit: unit ?? (type === "duration" ? "min" : null) }
}

/** `{ ts, day }`, or null when it is no time. A date alone is its midnight. */
function readTime(value, timezone, timeFormat) {
	const text = String(value ?? "").trim()
	if (text === "") return null
	const at = instant(text, timezone, timeFormat)
	if (!isValid(at)) return null
	return { ts: at.getTime(), day: format(at, "yyyy-MM-dd", { in: tz(timezone) }) }
}

function instant(text, timezone, timeFormat) {
	if (timeFormat) return parse(text, timeFormat, new TZDate(0, timezone))
	if (NUMBER.test(text)) return new Date(Number(text) < MS_FROM ? Number(text) * 1000 : Number(text))
	if (ZONED.test(text)) return new Date(text)
	if (DATE.test(text)) return parse(text, "yyyy-MM-dd", new TZDate(0, timezone))
	const [, day, hour, minute, second = "00"] = NAIVE.exec(text) ?? []
	return parse(`${day} ${hour}:${minute}:${second}`, "yyyy-MM-dd H:mm:ss", new TZDate(0, timezone))
}

/** `{ value, text }`, one of them null; or null for nothing. */
function readValue(raw, type) {
	if (typeof raw === "boolean") return { value: raw ? 1 : 0, text: null }
	const text = String(raw ?? "").trim()
	if (text === "") return null
	if (type === "text") return { value: null, text }
	const value = type === "duration" ? minutes(text) : number(text)
	if (value !== null) return { value, text: null }
	return type === "auto" ? { value: null, text } : null
}

/** `1,234`, `97%`, `-3.5` */
function number(text) {
	const bare = text
		.replace(/%$/, "")
		.replace(/,(?=\d{3}\b)/g, "")
		.trim()
	return NUMBER.test(bare) ? Number(bare) : null
}

/** `7h 30m`, `7:30`, or minutes already → minutes. */
function minutes(text) {
	if (NUMBER.test(text)) return Number(text)
	const clock = /^(\d+):(\d{2})(?::(\d{2}))?$/.exec(text)
	if (clock) return Number(clock[1]) * 60 + Number(clock[2]) + Number(clock[3] ?? 0) / 60
	return parseDuration(text, "m") ?? null
}

function isName(name) {
	return typeof name === "string" && name.trim() !== "" && NAME.test(name)
}

function isZone(timezone) {
	try {
		return Boolean(new Intl.DateTimeFormat("en", { timeZone: timezone }))
	} catch {
		return false
	}
}
