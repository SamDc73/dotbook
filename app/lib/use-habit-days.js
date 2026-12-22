import { effectiveTick, habitWords, usualAmount } from "@dotbook/core/habits"
import { useMutation, useMutationState, useQueryClient } from "@tanstack/react-query"
import { useMemo } from "react"
import { useDb } from "@/db/context"
import { grid, habits, setTick } from "../db/habits"
import { useLiveQuery } from "../db/use-live-query"
import { shiftDay } from "./day"

// Every habit with its last four weeks, newest first, and `mark` to answer a day.
// An answer still being written is shown at once, over what the database says;
// writes go one after another, so quick taps land in the order they were made.
//
//   const { rows, mark } = useHabitDays(day, draft)
//   mark({ habitId, day, answer: { value: "kept", amount: 30 } })

const DAYS = 28
const TICK = ["habit-tick"]
const GRID = ["habit-grid"]

export function useHabitDays(day, draft) {
	const db = useDb()
	const queryClient = useQueryClient()
	const fromDay = shiftDay(day, 1 - DAYS)
	const list = useLiveQuery(["habits"], () => habits(db))
	const history = useLiveQuery([...GRID, fromDay, day], () => grid(db, fromDay, day))

	const { mutate: mark } = useMutation({
		mutationKey: TICK,
		scope: { id: TICK[0] },
		networkMode: "always",
		mutationFn: ({ habitId, day: marked, answer }) => setTick(db, habitId, marked, answer),
		onSettled: () => queryClient.invalidateQueries({ queryKey: GRID }),
	})
	const pending = useMutationState({
		filters: { mutationKey: TICK, status: "pending" },
		select: (mutation) => mutation.state.variables,
	})

	const rows = useMemo(() => {
		const ticks = new Map()
		for (const tick of history) {
			const key = `${tick.habit_id}|${tick.day}`
			ticks.set(key, [...(ticks.get(key) ?? []), tick])
		}
		for (const { habitId, day: marked, answer } of draft ? [...pending, draft] : pending) {
			const key = `${habitId}|${marked}`
			const proposals = (ticks.get(key) ?? []).filter((tick) => tick.by === "llm")
			ticks.set(key, answer ? [...proposals, { ...answer, by: "manual" }] : proposals)
		}
		const days = Array.from({ length: DAYS }, (_, back) => shiftDay(day, -back))
		return list.map((habit) => {
			const own = days.map((d) => effectiveTick(ticks.get(`${habit.id}|${d}`) ?? NONE))
			return { habit, words: habitWords(habit), days, ticks: own, usual: usualAmount(own) }
		})
	}, [list, history, pending, draft, day])

	return { rows, mark }
}

const NONE = []
