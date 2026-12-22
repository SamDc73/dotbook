// Measurements on the server: written by the HTTP API, read by Trends and MCP.
// What a schema means is @dotbook/core/measurements' business.

import { publish } from "../sync/publish.js"

const COMPARED = ["day", "value", "text", "unit", "daily"]

/** Live rows from `from` to `to`, oldest first; `metric` and `source` narrow them, `limit` pages them. */
export function measurements(db, { from, to, metric = null, source = null, limit = -1, offset = 0 }) {
	return db.all(
		`SELECT * FROM measurements WHERE deleted_at IS NULL AND day BETWEEN ? AND ?
			AND metric = coalesce(?, metric) AND source = coalesce(?, source)
		ORDER BY ts, metric, source LIMIT ? OFFSET ?`,
		[from, to, metric, source, limit, offset]
	)
}

/** Sending the same data again changes nothing; a changed value replaces the old. */
export async function saveMeasurements(db, groupId, rows) {
	const counts = { added: 0, updated: 0, unchanged: 0 }
	const write = []
	for (const row of rows) {
		const stored = await db.get("SELECT * FROM measurements WHERE metric = ? AND source = ? AND ts = ?", [
			row.metric,
			row.source,
			row.ts,
		])
		if (stored?.deleted_at === null && COMPARED.every((column) => stored[column] === row[column])) {
			counts.unchanged++
			continue
		}
		counts[stored?.deleted_at === null ? "updated" : "added"]++
		write.push({ ...row, created_at: Date.now(), deleted_at: null })
	}
	await publish(db, groupId, "measurements", write)
	return counts
}

/** Soft: everything a source sent, or one metric of it. @returns how many went */
export async function removeMeasurements(db, groupId, { source, metric = null }) {
	const rows = await db.all(
		"SELECT * FROM measurements WHERE deleted_at IS NULL AND source = ? AND metric = coalesce(?, metric)",
		[source, metric]
	)
	const now = Date.now()
	await publish(
		db,
		groupId,
		"measurements",
		rows.map((row) => ({ ...row, deleted_at: now }))
	)
	return rows.length
}
