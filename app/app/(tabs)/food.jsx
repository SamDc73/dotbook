import { asEaten, foodDays, foodTotals, usualKcal } from "@dotbook/core/food"
import { parseLineTime } from "@dotbook/core/parse"
import { useCallback, useMemo, useState } from "react"
import { ScrollView, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useDb } from "@/db/context"
import { DateHeadline } from "../../components/DateHeadline"
import { FoodRow } from "../../components/FoodRow"
import { KeyboardAvoidingView } from "../../components/KeyboardAvoidingView"
import { Sparkline } from "../../components/Sparkline"
import { TaughtFoods } from "../../components/TaughtFoods"
import { Input } from "../../components/ui/Input"
import { Panel } from "../../components/ui/Panel"
import { Text } from "../../components/ui/Text"
import { TextAction } from "../../components/ui/TextAction"
import { days as axisOf } from "../../db/analysis"
import { addEntry, deleteEntry, stampedNow } from "../../db/entries"
import { foodOn } from "../../db/food"
import { useLiveQuery } from "../../db/use-live-query"
import { shiftDay, today } from "../../lib/day"
import { kcal, litres, macros, whole } from "../../lib/format"
import { tap } from "../../lib/haptics"
import { offerUndo } from "../../lib/undo"
import { useDayNav } from "../../lib/use-day-nav"
import { useToday } from "../../lib/use-today"

// Two weeks: enough to say what is usual, and what the bars show.
const WINDOW = 14
// The one thing logged often enough to deserve a tap: it writes the line you would have typed.
const GLASS = "250ml water"

// The day's food and water, added up from the lines already in the log. Nothing
// is entered twice: what is typed here is a log line too. No goal and no red
// number — only today beside what is usual for you.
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
	const { eaten, total, usual, bars } = useMemo(() => summary(foods, from, day), [foods, from, day])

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
						Nothing eaten in the log yet. Write it here or on Today, the way you would say it: 3 eggs and toast, 500ml
						water.
					</Text>
				) : (
					<Panel flush className="py-xs">
						{eaten.map((item) => (
							<FoodRow key={keyOf(item)} item={item} open={keyOf(item) === openKey} onToggle={toggle} />
						))}
					</Panel>
				)}
				{bars.some((value) => value !== null) ? (
					<Sparkline series={{ label: `Calories, ${WINDOW} days`, bars, format: "number" }} />
				) : null}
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
				<View className="flex-row items-baseline gap-xs">
					<Text className="font-mono text-title1 leading-title1 tabular-nums">{whole(total.kcal)}</Text>
					<Text variant="data">kcal</Text>
				</View>
				{total.kcal > 0 ? <Text variant="data">{macros(total)}</Text> : null}
				{usual === null ? null : <Text variant="data">usually {kcal(usual)}</Text>}
			</View>
			<View className="items-end gap-2xs">
				<Text className="font-mono text-title3 leading-title3 tabular-nums">{litres(total.waterMl)}</Text>
				<Text variant="data">water</Text>
				<View>
					<TextAction onPress={onGlass}>+ 250 ml</TextAction>
				</View>
			</View>
		</View>
	)
}

function summary(foods, from, day) {
	const byDay = foodDays(foods)
	const eaten = foods.filter((item) => item.day === day)
	return {
		eaten,
		total: foodTotals(eaten),
		usual: usualKcal(byDay, day),
		// A day with no calories logged is a gap, not a fast.
		bars: axisOf(from, day).map((one) => Math.round(byDay.get(one)?.kcal ?? 0) || null),
	}
}

// Picking today means following it, so it rolls over at midnight.
function followToday(day) {
	return day === today() ? null : day
}

function keyOf(item) {
	return `${item.entryId}:${item.n}`
}
