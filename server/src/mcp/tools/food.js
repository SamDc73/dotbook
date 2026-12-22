// Food: what the log's lines add up to, and what a name means.

import { foodDays, foodTotals, usualKcal } from "@dotbook/core/food"
import * as z from "zod/v4"
import { foodOn, forgetFood, searchFoods, taughtFoods, teachFood } from "../../db/food.js"
import { shiftDay } from "../../wallClock.js"
import { FROM, idOf, READ_ONLY, REMOVES, TO, WRITES } from "../fields.js"
import { range, reply } from "../reply.js"

const USUAL_DAYS = 14
const PER_100 = z.number().min(0).max(100).optional()

/** One day's foods and their sums, whole numbers — they are estimates. Null when none. */
export function foodDay(items) {
	if (items.length === 0) return null
	return { total: rounded(foodTotals(items)), foods: items.map(eaten) }
}

function eaten({ entryId, name, label, grams, kcal, protein, fat, carbs, source }) {
	return { lineId: entryId, name, is: label, ...rounded({ grams, kcal, protein, fat, carbs }), source }
}

function rounded(values) {
	return Object.fromEntries(
		Object.entries(values).map(([key, value]) => [key, value === null ? undefined : Math.round(value)])
	)
}

export function registerFoodTools(server, { db, groupId, canWrite }) {
	server.registerTool(
		"get_food",
		{
			title: "Calories and water",
			description:
				"What was eaten and drunk, read out of the log's lines: per day the foods, their weight, calories and " +
				"macros in grams, water in ml, and the total; plus the usual day's calories (a median). Estimates: an " +
				"amount nobody typed is a usual portion. Days with nothing logged are left out — unknown, not zero.",
			inputSchema: z.object({ from: FROM, to: TO }),
			annotations: READ_ONLY,
		},
		async (args) => {
			const days = range(args)
			const items = await foodOn(db, days.from, days.to)
			const recent = await foodOn(db, shiftDay(days.to, -USUAL_DAYS), days.to)
			const dates = [...new Set(items.map((item) => item.day))]
			return reply({
				...days,
				usualKcal: usualKcal(foodDays(recent), days.to),
				days: dates.map((day) => ({ day, ...foodDay(items.filter((item) => item.day === day)) })),
				taught: (await taughtFoods(db)).map(({ id, name, label, kcal, source }) => ({ id, name, label, kcal, source })),
			})
		}
	)

	server.registerTool(
		"search_foods",
		{
			title: "Look up a food",
			description: "The USDA foods a name could be, best first: nutrients per 100 g and a usual serving's weight.",
			inputSchema: z.object({ name: z.string().min(1) }),
			annotations: READ_ONLY,
		},
		async ({ name }) => reply({ foods: await searchFoods(name) })
	)

	if (!canWrite) return

	server.registerTool(
		"teach_food",
		{
			title: "Teach a food",
			description:
				"Say what a name means, in every line that says it, past and future: the person's own bread, a brand, a " +
				"recipe. `notFood: true` stops a word being read as food. To fix one line's amount, edit the line instead.",
			inputSchema: z.object({
				name: z.string().min(1).describe("The name as the lines write it, e.g. `protein shake`"),
				label: z.string().optional().describe("What it really is, e.g. `Huel Black, chocolate`"),
				kcalPer100g: z.number().min(0).max(900).optional(),
				proteinPer100g: PER_100,
				fatPer100g: PER_100,
				carbsPer100g: PER_100,
				servingGrams: z.number().positive().optional().describe("What one of it weighs"),
				notFood: z.boolean().optional(),
			}),
			annotations: WRITES,
		},
		async ({ name, label, kcalPer100g, proteinPer100g, fatPer100g, carbsPer100g, servingGrams, notFood }) => {
			const row = await teachFood(db, groupId, {
				name,
				label,
				kcal: kcalPer100g,
				protein: proteinPer100g,
				fat: fatPer100g,
				carbs: carbsPer100g,
				servingG: servingGrams,
				source: notFood ? "none" : "manual",
			})
			return reply({ id: row.id, name: row.name, label: row.label, kcalPer100g: row.kcal, source: row.source })
		}
	)

	server.registerTool(
		"forget_food",
		{
			title: "Forget a taught food",
			description: "Undo a teaching: lines that say the name go back to the earlier one, or the USDA reading.",
			inputSchema: z.object({ id: idOf("taught food") }),
			annotations: REMOVES,
		},
		async ({ id }) => reply({ forgotten: (await forgetFood(db, groupId, id)).label })
	)
}
