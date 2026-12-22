// The odds and ends of the web client's API: screen-time read, and the
// Markdown log out and back in. Led in by the
// bearer gate like every client route.

import { exportMarkdown, importMarkdown } from "../db/markdown.js"
import { rollupsOn } from "../db/screenTime.js"

const DAY = /^\d{4}-\d{2}-\d{2}$/

export function io(app) {
	// The ScreenTime section: one day's rollups.
	app.get("/api/v1/screen-time", async (c) => {
		const day = c.req.query("day")
		if (!DAY.test(day)) return c.json({ error: "a day is YYYY-MM-DD" }, 400)
		return c.json({ rollups: await rollupsOn(c.get("db"), day) })
	})

	// The whole log as one Markdown file (app/db/markdown.js's format, in core).
	app.get("/api/v1/export", async (c) => {
		const { text } = await exportMarkdown(c.get("db"))
		return c.body(text, 200, { "content-type": "text/markdown" })
	})

	// …and back in: every row that is not already there becomes a real row.
	app.post("/api/v1/import", async (c) => {
		const { markdown } = await c.req.json()
		if (typeof markdown !== "string") return c.json({ error: "expected { markdown }" }, 400)
		return c.json(await importMarkdown(c.get("db"), c.get("auth").user.id, markdown))
	})
}
