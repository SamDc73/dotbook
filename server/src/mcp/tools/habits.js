// Habits: the grid of verdicts, add and remove a habit, tick a day.

import { amountOf, amountText, cleanWords } from "@dotbook/core/habits"
import * as z from "zod/v4"
import { addHabit, answeredIn, habits, liveHabit, removeHabit, setTick, verdict, verdicts } from "../../db/habits.js"
import { today } from "../../wallClock.js"
import { FROM, idOf, OPTIONAL_DAY, READ_ONLY, REMOVES, TO, WRITES } from "../fields.js"
import { range, reply } from "../reply.js"

export function registerHabitTools(server, { db, groupId, canWrite }) {
	server.registerTool(
		"list_habits",
		{
			title: "List habits",
			description:
				"Every habit, whose name says which way it goes (`meditate`, `no sugar`), with its verdict per day: `kept` or " +
				"`broken`, and `answer` when it was a number (the habit has a `unit`) or one of its own `words` (lowest first); `by` the person (`manual`) or proposed by the classifier (`llm`, with its reasoning). " +
				"A person's verdict always wins. Days with no verdict are left out — absent is unknown, not broken.",
			inputSchema: z.object({ from: FROM, to: TO }),
			annotations: READ_ONLY,
		},
		async (args) => {
			const days = range(args)
			const all = await verdicts(db, days.from, days.to)
			const rows = await habits(db)
			return reply({
				...days,
				habits: rows.map((habit) => ({
					id: habit.id,
					name: habit.name,
					...answeredIn(habit),
					days: [...(all.get(habit.id) ?? new Map())]
						.sort(([a], [b]) => a.localeCompare(b))
						.map(([day, tick]) => ({ day, ...verdict(habit, tick) })),
				})),
			})
		}
	)

	if (!canWrite) return

	server.registerTool(
		"tick_habit",
		{
			title: "Tick a habit",
			description:
				"Record the person's verdict for a habit on a day: `kept`, `broken`, or `clear` to remove theirs " +
				"(a classifier proposal underneath, if any, shows again). A habit with a `unit` or `words` also takes " +
				"`answer` with `kept`: the number, or one of its words.",
			inputSchema: z.object({
				habitId: idOf("habit"),
				value: z.enum(["kept", "broken", "clear"]),
				answer: z.union([z.number(), z.string()]).optional(),
				day: OPTIONAL_DAY,
			}),
			annotations: { ...WRITES, idempotentHint: true },
		},
		async ({ habitId, value, answer, day = today() }) => {
			const habit = await liveHabit(db, habitId)
			const amount = amountOf(habit, answer)
			if (answer !== undefined && amount === null) {
				throw new Error(`"${answer}" is not an answer to ${habit.name} — list the habits for its unit or words.`)
			}
			await setTick(db, groupId, habitId, day, value === "clear" ? null : { value, amount })
			return reply({
				habit: habit.name,
				day,
				value: value === "clear" ? null : value,
				answer: value === "kept" ? (amountText(habit, amount) ?? undefined) : undefined,
			})
		}
	)

	server.registerTool(
		"add_habit",
		{
			title: "Add a habit",
			description:
				"Track a new habit. Let the name say which way it goes: `meditate` to keep doing, `no sugar` to keep not " +
				"doing. Each day is a yes or no, unless you give a `unit` (`min`, `pages`, empty for a bare number) or " +
				"`words`: 2 to 6 of the person's own, lowest first (`Bad`, `OK`, `Good`).",
			inputSchema: z.object({
				name: z.string().min(1),
				unit: z.string().optional(),
				words: z.array(z.string()).optional(),
			}),
			annotations: WRITES,
		},
		async ({ name, unit, words }) => {
			const scale = words ? cleanWords(words) : null
			if (words && !scale) {
				throw new Error("words is 2 to 6 different words, lowest first")
			}
			const habit = await addHabit(db, groupId, { name, unit: scale ? null : unit?.trim(), words: scale })
			return reply({ id: habit.id, name: habit.name, ...answeredIn(habit) })
		}
	)

	server.registerTool(
		"remove_habit",
		{
			title: "Remove a habit",
			description: "Stop tracking a habit. Its past verdicts are kept.",
			inputSchema: z.object({ id: idOf("habit") }),
			annotations: REMOVES,
		},
		async ({ id }) => reply({ removed: (await removeHabit(db, groupId, id)).name })
	)
}
