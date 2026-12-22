// Any data, from anywhere, by the schema it is sent with (docs/measurements.md).
// There is no screen for this: a script, a shortcut or a cron job posts here.

import { readMeasurements, SchemaError } from "@dotbook/core/measurements"
import { measurements as between, removeMeasurements, saveMeasurements } from "../db/measurements.js"
import { today } from "../wallClock.js"

const DAY = /^\d{4}-\d{2}-\d{2}$/
const MAX_ROWS = 5000
const PAGE = 500
const HERE = Intl.DateTimeFormat().resolvedOptions().timeZone

export function measurements(app) {
	app.post("/api/v1/measurements", async (c) => {
		const body = await c.req.json().catch(() => null)
		if (body === null || typeof body !== "object") return c.json({ error: "expected a JSON object" }, 400)
		try {
			const { rows, skipped } = readMeasurements({ ...body, timezone: body.timezone ?? HERE })
			if (rows.length > MAX_ROWS) return c.json({ error: `at most ${MAX_ROWS} values at a time` }, 413)
			const counts = await saveMeasurements(c.get("db"), c.get("auth").user.id, rows)
			return c.json({ ...counts, skipped })
		} catch (error) {
			if (!(error instanceof SchemaError)) throw error
			return c.json({ error: error.message }, 400)
		}
	})

	app.get("/api/v1/measurements", async (c) => {
		const { from, to = today(), metric, source, offset = "0" } = c.req.query()
		if (!/^\d+$/.test(offset)) return c.json({ error: "offset is a whole number" }, 400)
		if (!DAY.test(from ?? to) || !DAY.test(to)) return c.json({ error: "a day is YYYY-MM-DD" }, 400)
		const page = { limit: PAGE, offset: Number(offset) }
		const rows = await between(c.get("db"), { from: from ?? to, to, metric, source, ...page })
		return c.json({
			measurements: rows.map(({ created_at: _at, deleted_at: _gone, ...row }) => row),
			nextOffset: rows.length === PAGE ? page.offset + PAGE : null,
		})
	})

	app.delete("/api/v1/measurements", async (c) => {
		const { source, metric } = c.req.query()
		if (!source) return c.json({ error: "expected ?source=" }, 400)
		return c.json({ removed: await removeMeasurements(c.get("db"), c.get("auth").user.id, { source, metric }) })
	})
}
