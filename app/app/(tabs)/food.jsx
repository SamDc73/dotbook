import { asEaten, foodDays, foodTotals, usualKcal } from "@dotbook/core/food"
import { parseLineTime } from "@dotbook/core/parse"
import { useCallback, useMemo, useState } from "react"
import { ScrollView, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useDb } from "@/db/context"
import { DateHeadline } from "../../components/DateHeadline"
import { FoodRow } from "../../components/FoodRow"
import { KeyboardAvoidingView } from "../../components/KeyboardAvoidingView"
import { TaughtFoods } from "../../components/TaughtFoods"
import { Input } from "../../components/ui/Input"
import { Text } from "../../components/ui/Text"
import { TextAction } from "../../components/ui/TextAction"
import { addEntry, deleteEntry, stampedNow } from "../../db/entries"
import { foodOn } from "../../db/food"
import { useLiveQuery } from "../../db/use-live-query"
import { shiftDay, today } from "../../lib/day"
import { kcal, litres, whole } from "../../lib/format"
import { tap } from "../../lib/haptics"
import { offerUndo } from "../../lib/undo"
import { useDayNav } from "../../lib/use-day-nav"
import { useToday } from "../../lib/use-today"

// Two weeks: enough to say what is usual.
const WINDOW = 14
// The one thing logged often enough to deserve a tap: it writes the line you would have typed.
const GLASS = "250ml water"

// The day's food and water, added up from the lines already in the log. Nothing
// is entered twice: what is typed here is a log line too. No goal and no red
// number — only today beside what is usual for you. The rest is a tap away: a
// food's macros and what it was read as in its card, the days before in Trends.
export default function Food() {
	const db = useDb()
	const insets = useSafeAreaInsets()
	const current = useToday()
	const [picked, setPicked] = useState(null)
	const day = picked ?? current
	const [openKey, setOpenKey] = useState(null)
	const [text, setText] = useState("")

	const from = shiftDay(day, 1 - WINDOW)
	const foods = useLiveQuery(["food", from, day], () => foodOn(db, from, day))
	const { eaten, total, usual } = useMemo(() => summary(foods, day), [foods, day])

	const shift = useCallback((delta) => setPicked((shown) => followToday(shiftDay(shown ?? today(), delta))), [])
	const pan = useDayNav(shift)
	const toggle = useCallback((item) => setOpenKey((open) => (open === keyOf(item) ? null : keyOf(item))), [])

	function pick(next) {
		setPicked(followToday(next))
	}
	async function log(line) {
		const id = await addEntry(db, { day, ...stampedNow(line, day) })
		tap("logged")
		return id
	}
	async function add() {
		if (text.trim() === "") return
		const { timeText, body } = parseLineTime(text, day)
		await log(`${timeText} ${asEaten(body)}`.trim())
		setText("")
	}
	async function addGlass() {
		const id = await log(GLASS)
		offerUndo(`${GLASS} logged`, () => deleteEntry(db, id))
	}

	return (
		<KeyboardAvoidingView
			behavior="padding"
			className="flex-1 bg-background"
			style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
		>
			<DateHeadline day={day} section="food" onShift={shift} onPick={pick} />
			<ScrollView
				className="flex-1"
				contentContainerClassName="gap-md p-md"
				keyboardShouldPersistTaps="handled"
				{...pan.panHandlers}
			>
				<Totals total={total} usual={usual} onGlass={addGlass} />
				{eaten.length === 0 ? (
					<Text variant="line" className="text-on-surface-variant">
						Nothing yet. Say it the way you would: 3 eggs and toast.
					</Text>
				) : (
					<View>
						{eaten.map((item) => (
							<FoodRow key={keyOf(item)} item={item} open={keyOf(item) === openKey} onToggle={toggle} />
						))}
					</View>
				)}
				<TaughtFoods />
			</ScrollView>
			<View className="border-t border-outline-variant bg-surface px-md py-sm">
				<Input
					value={text}
					onChangeText={setText}
					onSubmitEditing={add}
					submitBehavior="submit"
					placeholder="3 eggs and toast"
				/>
			</View>
		</KeyboardAvoidingView>
	)
}

function Totals({ total, usual, onGlass }) {
	return (
		<View className="flex-row items-start justify-between gap-md">
			<View className="gap-2xs">
				<Text variant="title">{kcal(total.kcal)}</Text>
				{usual === null ? null : <Text variant="data">usually {whole(usual)}</Text>}
			</View>
			<View className="items-end gap-2xs">
				<Text variant="line">{litres(total.waterMl)} water</Text>
				<View>
					<TextAction onPress={onGlass}>+ 250 ml</TextAction>
				</View>
			</View>
		</View>
	)
}

// Water is the figure at the top; a row for every glass would say it twice.
function summary(foods, day) {
	const today = foods.filter((item) => item.day === day)
	return {
		eaten: today.filter((item) => item.waterMl === 0),
		total: foodTotals(today),
		usual: usualKcal(foodDays(foods), day),
	}
}

// Picking today means following it, so it rolls over at midnight.
function followToday(day) {
	return day === today() ? null : day
}

function keyOf(item) {
	return `${item.entryId}:${item.n}`
}
