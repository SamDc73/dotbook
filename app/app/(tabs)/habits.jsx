import { habitKind, tapAnswer } from "@dotbook/core/habits"
import { useCallback, useState } from "react"
import { ScrollView, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useDb } from "@/db/context"
import { DayDock } from "../../components/habits/DayDock"
import { NewHabit } from "../../components/habits/NewHabit"
import { RunsLane } from "../../components/habits/Runs"
import { Tide } from "../../components/habits/Tide"
import { TilesLane } from "../../components/habits/Tiles"
import { Week } from "../../components/habits/Week"
import { KeyboardAvoidingView } from "../../components/KeyboardAvoidingView"
import { ScreenHeader } from "../../components/ScreenHeader"
import { Text } from "../../components/ui/Text"
import { addHabit, removeHabit, restoreHabit } from "../../db/habits"
import { tap } from "../../lib/haptics"
import { offerUndo } from "../../lib/undo"
import { useHabitDays } from "../../lib/use-habit-days"
import { useHabitsView } from "../../lib/use-habits-view"
import { useToday } from "../../lib/use-today"

const LANES = { runs: RunsLane, tiles: TilesLane }

// One tap answers a day; the dock at the bottom changes the day that is picked,
// or takes a new habit when none is. The answer that counts is `effectiveTick`:
// a person's own wins over the classifier's proposal, which is drawn dashed.
export default function Habits() {
	const db = useDb()
	const insets = useSafeAreaInsets()
	const [view] = useHabitsView()
	const [picked, setPicked] = useState(null) // { habitId, day }
	const [draft, setDraft] = useState(null) // an amount still under the finger
	const { rows, mark } = useHabitDays(useToday(), draft)

	const pickedRow = picked && rows.find((row) => row.habit.id === picked.habitId)
	const pickedBack = pickedRow ? pickedRow.days.indexOf(picked.day) : -1

	const pick = useCallback((row, back) => setPicked({ habitId: row.habit.id, day: row.days[back] }), [])
	const close = useCallback(() => setPicked(null), [])

	function answer(row, back, next) {
		setDraft(null)
		mark({ habitId: row.habit.id, day: row.days[back], answer: next })
		tap(next?.value ?? "undone")
	}
	function press(row, back) {
		const selected = pickedRow === row && pickedBack === back
		const next = tapAnswer(row.habit, row.ticks[back], row.usual, selected)
		if (next !== undefined) answer(row, back, next)
		// Yes or no is done in one tap; in Tide the picked day is also where the dot stays.
		if (habitKind(row.habit) === "yesno" && view !== "tide") close()
		else pick(row, back)
	}
	function remove(habit) {
		removeHabit(db, habit.id)
		offerUndo("Habit removed", () => restoreHabit(db, habit.id))
	}

	const shown = { rows, picked, onPress: press, onRemove: remove }
	return (
		<KeyboardAvoidingView behavior="padding" className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
			<ScreenHeader
				title="Habits"
				lede={view === "tide" ? "Slide to look back, tap to mark" : "Tap a day to mark it"}
			/>
			<ScrollView className="flex-1" contentContainerClassName="pb-md" keyboardShouldPersistTaps="handled">
				{rows.length === 0 ? (
					<Text variant="line" className="p-md text-on-surface-variant">
						No habits yet. Name one below: "meditate", "no sugar", "pages read".
					</Text>
				) : null}
				{rows.length > 0 && view === "tide" ? <Tide {...shown} onPick={pick} /> : null}
				{rows.length > 0 && LANES[view] ? <Week {...shown} Lane={LANES[view]} onHold={pick} /> : null}
			</ScrollView>
			<View className="border-t border-outline-variant bg-surface px-md py-sm">
				{pickedBack === -1 ? (
					<NewHabit onAdd={(habit) => addHabit(db, habit)} />
				) : (
					<DayDock
						row={pickedRow}
						back={pickedBack}
						onDraft={(next) => setDraft({ ...picked, answer: next })}
						onAnswer={(next) => answer(pickedRow, pickedBack, next)}
						onClose={close}
					/>
				)}
			</View>
		</KeyboardAvoidingView>
	)
}
