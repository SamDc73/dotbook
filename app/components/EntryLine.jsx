import { foodTotals } from "@dotbook/core/food"
import { localDay, parseLineTime } from "@dotbook/core/parse"
import { CONFLICT_SOURCE } from "@dotbook/core/sync"
import Bell from "lucide-react-native/icons/bell"
import BellRing from "lucide-react-native/icons/bell-ring"
import { memo, useState } from "react"
import { Pressable, View } from "react-native"
import { useDb } from "@/db/context"
import { entryReminder, toggleEntryReminder } from "../db/reminders"
import { useLiveQuery } from "../db/use-live-query"
import { kcal } from "../lib/format"
import { gutter } from "../lib/gutter"
import { reconcile } from "../notifications/reminders"
import { FoodCard } from "./FoodCard"
import { InlineEdit } from "./InlineEdit"
import { TemplateExpansion } from "./TemplateExpansion"
import { TimePill } from "./TimePill"
import { TimerLine } from "./TimerLine"
import { DoneLine } from "./TodoLine"
import { Badge } from "./ui/Badge"
import { IconButton } from "./ui/IconButton"
import { PRESS_ROW } from "./ui/press"
import { Text } from "./ui/Text"

// One log line; a tap edits it in place, a hold deletes it. Memoised: a timer
// row redraws every second and the rest of the log must not.
export const EntryLine = memo(function EntryLine({
	entry,
	foods = NONE,
	editing = false,
	onEdit,
	onEdited,
	onLongPress,
	onConfirm,
	onStop,
}) {
	const db = useDb()
	const { body } = parseLineTime(entry.text, entry.day)
	const [expanded, setExpanded] = useState(false)
	const [openFood, setOpenFood] = useState(null) // the `n` of the food whose card is open
	const food = foods.find((item) => item.n === openFood)
	const energy = foodTotals(foods).kcal

	const isPlan = entry.kind === "plan"
	const passive = PASSIVE.has(entry.source)
	const tone = toneOf(isPlan, passive)
	const canRemind = isPlan && entry.ts_start !== null && entry.ts_start > Date.now()
	const reminders = useLiveQuery(
		["entry-reminder", entry.id],
		() => entryReminder(db, entry.id).then((row) => (row ? [row] : [])),
		{ enabled: canRemind }
	)
	const hasReminder = reminders.length > 0

	if (entry.kind === "timer") {
		return <TimerLine entry={entry} onStop={onStop} onAbandon={onLongPress} />
	}
	// A todo's own line — written by the app, or typed in so many words
	// ("anki deck done") and linked to it: its box, struck when it closed it.
	if (entry.source === "todo" || entry.todo_role) {
		return <DoneLine entry={entry} />
	}
	if (editing) {
		return (
			<View className={gutter(entry.ts_start)}>
				<InlineEdit entry={entry} onDone={onEdited} />
			</View>
		)
	}

	function press() {
		onEdit(entry)
	}
	function longPress() {
		onLongPress(entry)
	}
	function toggle() {
		setExpanded((open) => !open)
	}
	function closeFood() {
		setOpenFood(null)
	}
	function confirm() {
		onConfirm(entry)
	}
	async function bell() {
		await toggleEntryReminder(db, entry)
		await reconcile(db)
	}

	return (
		<View className={gutter(entry.ts_start)}>
			<Pressable
				onPress={press}
				onLongPress={longPress}
				className={`flex-row items-baseline gap-sm py-xs ${PRESS_ROW}`}
			>
				{passive ? (
					<Text variant="mono" className="text-tertiary">
						◇
					</Text>
				) : null}
				{!passive && entry.ts_start !== null ? <TimePill tsStart={entry.ts_start} tsEnd={entry.ts_end} /> : null}
				<Text variant="line" className={`flex-1 ${tone}`}>
					{segments(body, foods).map((part) => (
						<Text
							key={part.at}
							variant="line"
							className={partClass(part, passive, tone)}
							onPress={part.food ? () => setOpenFood(part.food.n === openFood ? null : part.food.n) : undefined}
						>
							{part.text}
						</Text>
					))}
				</Text>
				{energy > 0 ? <Text variant="data">{kcal(energy)}</Text> : null}
				{isPlan && hasPassed(entry) ? (
					<Badge inline variant="warning" onPress={confirm}>
						did it?
					</Badge>
				) : null}
				{canRemind ? (
					<IconButton
						as={hasReminder ? BellRing : Bell}
						label={hasReminder ? "Remove reminder" : "Remind me at this time"}
						onPress={bell}
						className="-my-lg -mr-xs self-center"
						iconClassName={hasReminder ? "text-primary" : "text-outline"}
					/>
				) : null}
				{/* The other side of a sync clash, kept as its own line (core sync/conflicts.js). */}
				{entry.source === CONFLICT_SOURCE ? (
					<Badge
						inline
						variant="warning"
						accessibilityLabel="The same line was changed on another device; this is the other version"
					>
						other version
					</Badge>
				) : null}
				{entry.template_name !== null ? (
					<Badge inline variant="primary" onPress={toggle}>
						{entry.template_name} v{entry.version_label} {expanded ? "▾" : "▸"}
					</Badge>
				) : null}
			</Pressable>
			{expanded ? <TemplateExpansion entry={entry} /> : null}
			{food ? <FoodCard item={food} onDone={closeFood} /> : null}
		</View>
	)
})

const NONE = []

// Sources that write lines nobody typed. They read as the machine's voice.
const PASSIVE = new Set(["android:usagestats", "ext:firefox"])

function toneOf(isPlan, passive) {
	if (passive) return "text-tertiary"
	return isPlan ? "text-on-surface-variant" : "text-on-surface"
}

// A food is marked by its line, not only a colour; a bracketed aside is muted.
function partClass(part, passive, tone) {
	if (part.food) return `${tone} underline decoration-dotted decoration-outline`
	return part.muted && !passive ? "text-on-surface-variant" : tone
}

// `breakfast ready (did some cleaning) — 3 eggs` → the bracketed part is an
// aside, `eggs` a food. Each piece remembers where it started, which keys it.
function segments(body, foods) {
	const parts = []
	let at = 0
	for (const food of foods.filter((item) => item.at !== null)) {
		parts.push(...asides(body.slice(at, food.at), at))
		at = food.at + food.length
		parts.push({ at: food.at, text: body.slice(food.at, at), food })
	}
	return [...parts, ...asides(body.slice(at), at)]
}

function asides(text, start) {
	const parts = []
	let at = start
	for (const piece of text.split(/(\([^)]*\))/)) {
		if (piece !== "") parts.push({ at, text: piece, muted: piece.startsWith("(") })
		at += piece.length
	}
	return parts
}

// A plan's moment is its end for a range, its start otherwise; an untimed plan
// has passed once its day has.
function hasPassed(entry) {
	const now = Date.now()
	const moment = entry.ts_end ?? entry.ts_start
	if (moment !== null) return moment < now
	return entry.day < localDay(now)
}
