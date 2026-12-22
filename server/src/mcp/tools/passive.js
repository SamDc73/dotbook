// Passive data — measurements and screen time. Read only.

import { dailyMeasurements } from "@dotbook/core/measurements"
import * as z from "zod/v4"
import { measurements } from "../../db/measurements.js"
import { screenTime } from "../../db/passive.js"
import { FROM, READ_ONLY, TO } from "../fields.js"
import { range, reply } from "../reply.js"

/** Whatever was measured, one value per metric, source and day. */
export async function measured(db, from, to) {
	return dailyMeasurements(await measurements(db, { from, to }))
}

export function registerPassiveTools(server, { db }) {
	server.registerTool(
		"get_passive_data",
		{
			title: "Measurements and screen time",
			description:
				"What was recorded without being typed, per day range: whatever the person's devices sent " +
				"(sleep, steps, weight …: one value per metric, source and day), and screen time in seconds — apps and sites apart. " +
				"Sites are a breakdown of the browser app's own time: never add the two lists together.",
			inputSchema: z.object({ from: FROM, to: TO }),
			annotations: READ_ONLY,
		},
		async (args) => {
			const days = range(args)
			return reply({
				...days,
				measurements: await measured(db, days.from, days.to),
				screenTime: await screenTime(db, days.from, days.to),
			})
		}
	)
}
