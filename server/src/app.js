// The HTTP surface, built by a factory so tests can pass in-memory databases.
// A token names the caller (db/accounts.js): device tokens for sync and
// ingest, MCP tokens for AI tools. A user is their own database and sync group.

import { Timestamp } from "@actual-app/crdt"
import { applyMessages, relay } from "@dotbook/core/sync"
import { Hono } from "hono"
import { bearerAuth } from "hono/bearer-auth"
import { getConnInfo } from "hono/bun"
import { cors } from "hono/cors"
import { validator } from "hono/validator"
import { rateLimiter } from "hono-rate-limiter"
import { classifyDay, classifyStatus, clearRuns, runPending } from "./ai/classify.js"
import { days } from "./client/days.js"
import { food } from "./client/food.js"
import { habits } from "./client/habits.js"
import { io } from "./client/io.js"
import { lines } from "./client/lines.js"
import { measurements } from "./client/measurements.js"
import { recurrences } from "./client/recurrences.js"
import { reminders } from "./client/reminders.js"
import { templates } from "./client/templates.js"
import { timers } from "./client/timers.js"
import { todos } from "./client/todos.js"
import { trends } from "./client/trends.js"
import {
	AccountError,
	authenticate,
	createUser,
	DEFAULT_MIN_PASSWORD,
	issueToken,
	revokeToken,
	tokenOwner,
	userCount,
} from "./db/accounts.js"
import { addBrowserTime } from "./ingest/browserTime.js"
import { mcpRoute } from "./mcp/handler.js"
import { validateBrowserTime, validateClassify, validateCredentials, validateSyncBody } from "./validate.js"
import { serveWeb } from "./web.js"

// Guessing a password is slow by design: this many tries a minute per address.
const LOGIN_TRIES_PER_MINUTE = 10

/**
 * @param {{ accounts: import("@dotbook/core/sync").SyncDb,
 *           databaseFor: (userId: string) => Promise<import("@dotbook/core/sync").SyncDb>,
 *           corsOrigins: string[], signup?: "first"|"open"|"closed",
 *           classifier?: import("./ai/adapter.js").Classifier | null,
 *           webRoot?: string | null }} options
 */
export function createApp({
	accounts,
	databaseFor,
	corsOrigins,
	signup = "first",
	minPassword = DEFAULT_MIN_PASSWORD,
	classifier = null,
	webRoot = null,
}) {
	const app = new Hono()
	app.use("/api/v1/*", cors({ origin: corsOrigins }))

	// No token: a container health check has none.
	app.get("/api/v1/health", (c) => c.json({ ok: true }))

	async function signupOpen() {
		if (signup === "open") return true
		if (signup === "closed") return false
		return (await userCount(accounts)) === 0
	}

	// A login is a device token: what the app stores and sends from then on.
	async function session(user, device) {
		const { token } = await issueToken(accounts, user.id, "device", device)
		return { token, user: { id: user.id, name: user.name }, groupId: user.id }
	}

	const slow = rateLimiter({
		windowMs: 60 * 1000,
		limit: LOGIN_TRIES_PER_MINUTE,
		keyGenerator: address,
		message: { error: "too many tries — wait a minute" },
	})

	app.post("/api/v1/users", slow, validator("json", validateCredentials), async (c) => {
		if (!(await signupOpen())) {
			return c.json({ error: "sign-up is closed on this server" }, 403)
		}
		const { username, password, device } = c.req.valid("json")
		try {
			const user = await createUser(accounts, { name: username, password, minPassword })
			return c.json(await session(user, device), 201)
		} catch (error) {
			if (error instanceof AccountError) {
				return c.json({ error: error.message }, error.status)
			}
			throw error
		}
	})

	app.post("/api/v1/sessions", slow, validator("json", validateCredentials), async (c) => {
		const { username, password, device } = c.req.valid("json")
		const user = await authenticate(accounts, username, password)
		if (!user) {
			return c.json({ error: "wrong username or password" }, 401)
		}
		return c.json(await session(user, device), 201)
	})

	// AI tools carry MCP tokens; the route checks them itself (mcp/handler.js).
	app.all("/api/v1/mcp", mcpRoute({ accounts, databaseFor, corsOrigins }))

	// Everything below is a device's: its token names the user, and with the user their database.
	app.use(
		"/api/v1/*",
		bearerAuth({
			verifyToken: async (token, c) => {
				const owner = await tokenOwner(accounts, token)
				if (owner?.scope !== "device") return false
				c.set("auth", owner)
				c.set("db", await databaseFor(owner.user.id))
				return true
			},
		})
	)

	app.get("/api/v1/users/current", (c) => c.json(c.get("auth").user))

	app.delete("/api/v1/sessions/current", async (c) => {
		await revokeToken(accounts, c.get("auth").tokenId)
		return c.body(null, 204)
	})

	app.post("/api/v1/sync", validator("json", validateSyncBody), async (c) => {
		const body = c.req.valid("json")
		// A user is their own group; a device claiming another is refused.
		if (body.groupId !== c.get("auth").user.id) {
			return c.json({ error: "unknown group" }, 403)
		}
		const db = c.get("db")
		// The replica first — the web app and MCP read it. A batch it refuses is
		// not relayed either, so the device sends it again rather than the relay
		// holding what the replica never got. A device whose clock is more than
		// the CRDT's drift limit ahead of ours is refused rather than let its
		// timestamps poison every other device's clock.
		try {
			await applyMessages(db, body.messages)
		} catch (error) {
			if (error instanceof Timestamp.ClockDriftError) {
				return c.json({ error: "device clock is too far ahead of the server" }, 409)
			}
			throw error
		}
		return c.json(await relay(db, body))
	})

	app.post("/api/v1/browser-time", validator("json", validateBrowserTime), async (c) => {
		const accepted = await addBrowserTime(c.get("db"), c.get("auth").user.id, c.req.valid("json"))
		return c.json({ accepted })
	})

	app.post("/api/v1/classify", validator("json", validateClassify), async (c) => {
		if (!classifier) {
			return c.json({ error: "no AI provider configured" }, 503)
		}
		const { day, all } = c.req.valid("json")
		const db = c.get("db")
		const userId = c.get("auth").user.id
		if (day) {
			return c.json({ day, ticks: await classifyDay(db, day, userId, classifier) })
		}
		if (all) {
			await clearRuns(db, classifier)
		}
		// Deferred: answer with the queue length now and classify in the background.
		runPending(db, userId, classifier)
		return c.json(await classifyStatus(db, classifier))
	})

	app.get("/api/v1/classify/status", async (c) => {
		if (!classifier) {
			return c.json({ error: "no AI provider configured" }, 503)
		}
		return c.json(await classifyStatus(c.get("db"), classifier))
	})

	// The web client's routes (server/src/client/): the browser holds no
	// database — the server is its database, behind the same device token a
	// phone uses. Everything a screen can do, an AI tool can do over MCP too,
	// the same server-side write either way.
	for (const client of [
		days,
		food,
		habits,
		io,
		lines,
		measurements,
		recurrences,
		reminders,
		templates,
		timers,
		todos,
		trends,
	]) {
		client(app)
	}

	// Last: the web app itself (server/src/web.js). Every API route above it
	// answers first; an unmatched /api path stays a 404, never index.html.
	if (webRoot) serveWeb(app, webRoot)

	return app
}

// The caller's address: what a reverse proxy forwards, else the socket's; in tests, neither.
function address(c) {
	const forwarded = c.req.header("x-forwarded-for")
	if (forwarded) {
		return forwarded.split(",")[0].trim()
	}
	try {
		return getConnInfo(c).remote.address ?? "unknown"
	} catch {
		return "unknown"
	}
}
