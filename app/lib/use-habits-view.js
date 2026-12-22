import { useQuery, useQueryClient } from "@tanstack/react-query"
import Storage from "./kv"

// How this device draws the Habits screen; picked in Settings.

const KEY = "habits-view"
const QUERY = ["pref", KEY]

export const HABIT_VIEWS = [
	{ value: "runs", label: "Runs", about: "Days in a row join into one bar" },
	{ value: "tiles", label: "Tiles", about: "Every day in its own square" },
	{ value: "tide", label: "Tide", about: "Two weeks of each habit, as water" },
]
const DEFAULT = HABIT_VIEWS[0].value

async function readView() {
	const saved = await Storage.getItemAsync(KEY)
	return HABIT_VIEWS.some((view) => view.value === saved) ? saved : DEFAULT
}

/** `[view, setView]`; null until the saved one is read, so the wrong one never flashes. */
export function useHabitsView() {
	const queryClient = useQueryClient()
	const { data: view = null } = useQuery({ queryKey: QUERY, queryFn: readView })
	function setView(next) {
		queryClient.setQueryData(QUERY, next)
		Storage.setItemAsync(KEY, next)
	}
	return [view, setView]
}
