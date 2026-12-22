// Food over HTTP for the web client: what the log's lines add up to, the USDA
// search, barcodes, and what the person taught. The work is server/src/db/food.js,
// which the MCP tools share.

import { isBarcode, lookupBarcode } from "@dotbook/core/food"
import { foodOn, forgetFood, restoreFood, searchFoods, taughtFoods, teachFood } from "../db/food.js"
import { today } from "../wallClock.js"

const DAY = /^\d{4}-\d{2}-\d{2}$/

export function food(app) {
	// Every food from `from` (or just `day`) to `day`; the screens sum them.
	app.get("/api/v1/food", async (c) => {
		const day = c.req.query("day") || today()
		const from = c.req.query("from") || day
		if (!DAY.test(day) || !DAY.test(from)) return c.json({ error: "a day is YYYY-MM-DD" }, 400)
		return c.json({ foods: await foodOn(c.get("db"), from, day) })
	})

	app.get("/api/v1/food-search", async (c) => {
		const query = c.req.query("q")?.trim()
		if (!query) return c.json({ error: "expected ?q=" }, 400)
		return c.json({ foods: await searchFoods(query) })
	})

	// Asked of Open Food Facts by the server, so the browser talks to nobody else.
	app.get("/api/v1/barcodes/:code", async (c) => {
		const code = c.req.param("code")
		if (!isBarcode(code)) return c.json({ error: "a barcode is 8 to 14 digits" }, 400)
		try {
			return c.json({ food: await lookupBarcode(code) })
		} catch (error) {
			return c.json({ error: error.message }, 502)
		}
	})

	app.get("/api/v1/taught-foods", async (c) => c.json({ foods: await taughtFoods(c.get("db")) }))

	app.post("/api/v1/taught-foods", async (c) => {
		const body = await c.req.json().catch(() => ({}))
		try {
			return c.json({ food: await teachFood(c.get("db"), c.get("auth").user.id, body) }, 201)
		} catch (error) {
			if (!error.message.startsWith("A ")) throw error
			return c.json({ error: error.message }, 400)
		}
	})

	app.delete("/api/v1/taught-foods/:id", async (c) => {
		try {
			await forgetFood(c.get("db"), c.get("auth").user.id, c.req.param("id"))
			return c.body(null, 204)
		} catch (error) {
			if (!error.message.startsWith("No taught food")) throw error
			return c.json({ error: error.message }, 404)
		}
	})

	app.post("/api/v1/taught-foods/:id/restore", async (c) => {
		await restoreFood(c.get("db"), c.get("auth").user.id, c.req.param("id"))
		return c.body(null, 204)
	})
}
