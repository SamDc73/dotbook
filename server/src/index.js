// Dotbook server — web app, sync relay, browser-time ingest, LLM
// classification, MCP. One process, plain HTTP on PORT: self-hosted on a
// network only its owner reaches.

import { join } from "node:path"
import { classifierFor } from "./ai/adapter.js"
import { runPending } from "./ai/classify.js"
import { createApp } from "./app.js"
import { CONFIG } from "./config.js"
import { ensureAccountTables, users } from "./db/accounts.js"
import { openDatabase } from "./db/adapter.js"
import { readAllFoods } from "./db/food.js"
import { userDatabases } from "./db/perUser.js"

const accounts = openDatabase(join(CONFIG.dataDir, "accounts.sqlite"))
await ensureAccountTables(accounts)
const databaseFor = userDatabases(CONFIG.dataDir)

const classifier = classifierFor(CONFIG.ai)
const app = createApp({
	accounts,
	databaseFor,
	corsOrigins: CONFIG.corsOrigins,
	signup: CONFIG.signup,
	minPassword: CONFIG.minPassword,
	classifier,
	webRoot: CONFIG.webRoot,
})

// Classification is deferred and periodic: every user's finished days, whenever
// the server is up, and never on the sync path.
if (classifier) {
	setInterval(
		async () => {
			for (const user of await users(accounts)) {
				await runPending(await databaseFor(user.id), user.id, classifier)
			}
		},
		CONFIG.classifyEveryMin * 60 * 1000
	)
}

Bun.serve({ fetch: app.fetch, port: CONFIG.port })

// Every line whose foods were never read, or were read under older rules.
for (const user of await users(accounts)) {
	try {
		await readAllFoods(await databaseFor(user.id))
	} catch (error) {
		// Derived data: worth a line in the log, never the server.
		console.error("reading foods:", error)
	}
}
