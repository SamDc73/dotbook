import { localDay, parseLineTime } from "@dotbook/core/parse"
import { useRouter } from "expo-router"
import Play from "lucide-react-native/icons/play"
import Square from "lucide-react-native/icons/square"
import SquareCheck from "lucide-react-native/icons/square-check"
import SquareDashed from "lucide-react-native/icons/square-dashed"
import { memo, useState } from "react"
import { Pressable, View } from "react-native"
import { useDb } from "@/db/context"
import { scheduleTodo } from "../db/todos"
import { shiftDay, today } from "../lib/day"
import { clock, weekday } from "../lib/format"
import { gutter } from "../lib/gutter"
import { tap } from "../lib/haptics"
import { TimeColumn, TimePill } from "./TimePill"
import { Badge } from "./ui/Badge"
import { Icon } from "./ui/Icon"
import { HIT_SLOP, PRESS_INK, PRESS_ROW } from "./ui/press"
import { Text } from "./ui/Text"

// An open todo in the Today log: tap the box to finish it, hold the row to trash
// it, tap the text for the Todos screen. A late one's chip offers it a time; the
// due date stays put, so `3d late` still counts.
export const TodoLine = memo(function TodoLine({ todo, onClose }) {
	const router = useRouter()
	const [choosing, setChoosing] = useState(false)
	const unplanned = todo.days_late > 0 && !(todo.planned_start > Date.now())

	function done() {
		onClose(todo, "done")
	}
	function trash() {
		onClose(todo, "trashed")
	}
	function open() {
		router.push("/todos")
	}
	function toggleChoosing() {
		setChoosing((shown) => !shown)
	}

	const timed = todo.planned_start !== null
	const box = <Icon as={Square} className="text-on-surface-variant" />

	return (
		<>
			<Pressable onLongPress={trash} className={`${gutter(null)} flex-row items-baseline gap-sm py-xs ${PRESS_ROW}`}>
				<Pressable
					onPress={done}
					hitSlop={HIT_SLOP}
					accessibilityLabel={`Done: ${todo.text}`}
					className={`${timed ? "-my-xs self-center" : ""} ${PRESS_INK}`}
				>
					{timed ? box : <TimeColumn>{box}</TimeColumn>}
				</Pressable>
				{timed && localDay(todo.planned_start) !== today() ? (
					<Text variant="data">{weekday(localDay(todo.planned_start))}</Text>
				) : null}
				{timed ? <TimePill tsStart={todo.planned_start} tsEnd={todo.planned_end} /> : null}
				<Pressable onPress={open} className="flex-1">
					<Text variant="line">{todo.text}</Text>
				</Pressable>
				{todo.started_ts !== null ? (
					<Badge inline variant="primary">
						working on it
					</Badge>
				) : null}
				{todo.days_late > 0 ? (
					<Badge inline variant="error" onPress={unplanned ? toggleChoosing : undefined}>
						{lateLabel(todo.days_late)}
					</Badge>
				) : null}
			</Pressable>
			{choosing && unplanned ? <WhenChoices todo={todo} onClose={onClose} onDone={toggleChoosing} /> : null}
		</>
	)
})

const BLOCK_MS = 30 * 60000

// One tap gives the todo a half-hour plan block, with the ring at its start.
function WhenChoices({ todo, onClose, onDone }) {
	const db = useDb()
	async function plan(slot) {
		const text = `${clock(slot.start)} -> ${clock(slot.start + BLOCK_MS)} ${todo.text}`
		await scheduleTodo(db, todo, { day: slot.day, text })
		tap("logged")
		onDone()
	}
	function drop() {
		onClose(todo, "trashed")
	}
	return (
		<View className={`${gutter(null)} flex-row flex-wrap gap-xs pb-xs`}>
			{slotsFrom(Date.now()).map((slot) => (
				<Badge key={slot.day + slot.start} variant="primary" onPress={() => plan(slot)}>
					{slot.label}
				</Badge>
			))}
			<Badge variant="surface" onPress={drop}>
				drop
			</Badge>
		</View>
	)
}

// Nearest first: the next whole hour at least half an hour away (until 10 pm),
// tomorrow at 9, and Monday at 9 when that is not tomorrow.
function slotsFrom(now) {
	const day = today()
	const slots = []
	const soon = new Date(now + BLOCK_MS)
	soon.setHours(soon.getHours() + 1, 0, 0, 0)
	if (soon.getDate() === new Date(now).getDate() && soon.getHours() < 22) {
		slots.push({ day, start: soon.getTime(), label: clock(soon) })
	}
	const tomorrow = shiftDay(day, 1)
	slots.push({ day: tomorrow, start: nineOn(tomorrow), label: `tmr ${clock(nineOn(tomorrow))}` })
	const monday = shiftDay(day, (8 - new Date(now).getDay()) % 7 || 7)
	if (monday !== tomorrow) {
		slots.push({ day: monday, start: nineOn(monday), label: `${weekday(monday)} ${clock(nineOn(monday))}` })
	}
	return slots
}

function nineOn(day) {
	const [year, month, date] = day.split("-").map(Number)
	return new Date(year, month - 1, date, 9).getTime()
}

// A line that is a todo's moment: the box tells which. Done or trashed —
// whether the app wrote `done: …` or the person typed `anki deck done` — is
// struck; started is not, it is the beginning of the time on it.
export const DoneLine = memo(function DoneLine({ entry }) {
	const { timeText, body } = parseLineTime(entry.text, entry.day)
	const role = roleOf(entry, body)
	const text = entry.todo_text ?? body.replace(/^(done|trashed|started):\s*/, "")
	const struck = role !== "started"
	const glyph = <Icon as={GLYPH[role]} className={struck ? "text-success" : "text-primary"} />
	return (
		<Pressable
			className={`${gutter(entry.ts_start)} flex-row items-baseline gap-sm py-xs`}
			accessibilityLabel={`${role === "finished" ? "done" : role}: ${text}`}
			accessibilityRole="text"
		>
			{timeText === "" ? (
				<TimeColumn>{glyph}</TimeColumn>
			) : (
				<>
					<View className="-my-xs self-center">{glyph}</View>
					<TimePill tsStart={entry.ts_start} tsEnd={entry.ts_end} />
				</>
			)}
			<Text variant="line" className={struck ? "flex-1 text-on-surface-variant line-through" : "flex-1"}>
				{text}
			</Text>
		</Pressable>
	)
})

const GLYPH = { finished: SquareCheck, trashed: SquareDashed, started: Play }

// The role comes from the link the line carries (`entries.todo_role`), or from
// the word the app wrote at its front.
function roleOf(entry, body) {
	if (entry.todo_role) return entry.todo_role
	const word = /^(done|trashed|started):/.exec(body)?.[1] ?? "done"
	return word === "done" ? "finished" : word
}

// `yesterday`, `3d late`
function lateLabel(daysLate) {
	if (daysLate === 1) return "yesterday"
	return `${daysLate}d late`
}
