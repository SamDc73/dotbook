import { partsFromRule } from "@dotbook/core/recurrence"
import * as DocumentPicker from "expo-document-picker"
import { File } from "expo-file-system"
import { useState } from "react"
import { Pressable, View } from "react-native"
import { useDb } from "@/db/context"
import {
	addRecurrence,
	importIcs,
	recurrences,
	removeRecurrence,
	replaceRecurrence,
	restoreRecurrence,
} from "../db/recurrences"
import { useLiveQuery } from "../db/use-live-query"
import { clockAt } from "../lib/format"
import { offerUndo } from "../lib/undo"
import { RecurrenceForm } from "./RecurrenceForm"
import { PRESS_INK } from "./ui/press"
import { Text } from "./ui/Text"
import { TextAction } from "./ui/TextAction"

// The rules behind the lines that fill themselves in: class every Tue/Thu,
// lunch at 5 daily. They sit at the foot of the Todos list, shut behind one
// quiet toggle, and open as one more section of it. Tap a rule to edit
// or remove it, or import a timetable.
//
// `children` is what shares the toggle's row (the list's own Show closed).
export function RecurringSection({ children }) {
	const db = useDb()
	const [shown, setShown] = useState(false)
	const [editing, setEditing] = useState(null) // null | "new" | a rule row
	const [imported, setImported] = useState(null) // what the last .ics import did, as a line

	const rules = useLiveQuery(["recurrences"], () => recurrences(db))
	const label = toggleLabel(shown, rules.length)

	function toggle() {
		setShown(!shown)
		setEditing(null)
		setImported(null)
	}
	function startNew() {
		setEditing("new")
	}
	function stopEditing() {
		setEditing(null)
	}

	async function save(fields) {
		if (editing === "new") {
			await addRecurrence(db, fields)
		} else {
			await replaceRecurrence(db, editing.id, fields)
		}
		setEditing(null)
	}

	async function pickIcs() {
		try {
			const text = await readPickedFile()
			if (text === null) return
			const counts = await importIcs(db, text, Intl.DateTimeFormat().resolvedOptions().timeZone)
			setImported(`imported ${counts.rules} rules and ${counts.oneOffs} one-off lines`)
		} catch (error) {
			setImported(`import failed: ${error.message}`)
		}
	}

	function remove(rule) {
		setEditing(null)
		removeRecurrence(db, rule.id)
		offerUndo("Rule removed", () => restoreRecurrence(db, rule.id))
	}

	return (
		<View>
			{shown ? (
				<View>
					<Text variant="eyebrow" className="pt-md pb-2xs">
						Recurring
					</Text>
					{rules.length === 0 ? (
						<Text variant="line" className="py-xs text-on-surface-variant">
							No rules yet. A class, a standup, rent day: make one, or import a calendar.
						</Text>
					) : null}
					{rules.map((rule) =>
						rule.id === editing?.id ? (
							<RecurrenceForm
								key={rule.id}
								initial={toForm(rule)}
								onSave={save}
								onCancel={stopEditing}
								onRemove={() => remove(rule)}
							/>
						) : (
							<RuleRow key={rule.id} rule={rule} onPress={setEditing} onLongPress={remove} />
						)
					)}
					{editing === "new" ? <RecurrenceForm onSave={save} onCancel={stopEditing} /> : null}
					{imported === null ? null : (
						<Text variant="data" className="py-xs">
							{imported}
						</Text>
					)}
					<View className="flex-row gap-md pt-xs">
						<TextAction onPress={startNew}>New rule</TextAction>
						<TextAction onPress={pickIcs}>Import .ics</TextAction>
					</View>
				</View>
			) : null}
			<View className="flex-row gap-md py-md">
				{children}
				<TextAction onPress={toggle}>{label}</TextAction>
			</View>
		</View>
	)
}

function toggleLabel(shown, count) {
	if (shown) return "Hide recurring"
	return count > 0 ? `Recurring · ${count}` : "Recurring"
}

function RuleRow({ rule, onPress, onLongPress }) {
	function press() {
		onPress(rule)
	}
	function longPress() {
		onLongPress(rule)
	}
	return (
		<Pressable onPress={press} onLongPress={longPress} className={`gap-3xs py-xs ${PRESS_INK}`}>
			<Text variant="line">{rule.text}</Text>
			<Text variant="data">
				{describe(rule)} · {rule.kind}
				{rule.source === "import:ics" ? " · ics" : null}
			</Text>
		</Pressable>
	)
}

// The rule as a person would say it: `every Tue, Thu at 14:00`, `every 2 weeks on Mon at 9:00`.
function describe(rule) {
	const parts = partsFromRule(rule)
	const at = `at ${clockAt(parts.hour, parts.minute)}`
	const unit = { daily: "day", weekly: "week", monthly: "month" }[parts.freq]
	const every = parts.interval > 1 ? `every ${parts.interval} ${unit}s` : `${parts.freq}`
	const days = parts.byDay.map((code) => DAY_NAME[code.slice(-2)]).join(", ")
	if (parts.freq === "weekly" && days !== "") {
		return parts.interval > 1 ? `${every} on ${days} ${at}` : `every ${days} ${at}`
	}
	if (parts.freq === "monthly") {
		const dayOfMonth = Number(parts.dtstart.slice(-2))
		return `${every} on the ${dayOfMonth}${ordinal(dayOfMonth)} ${at}`
	}
	const span = rule.duration_min ? ` for ${rule.duration_min} min` : ""
	return `${every} ${at}${span}`
}

const DAY_NAME = { MO: "Mon", TU: "Tue", WE: "Wed", TH: "Thu", FR: "Fri", SA: "Sat", SU: "Sun" }

// 1st, 2nd, 3rd, 4th … 11th, 12th, 13th … 21st.
function ordinal(n) {
	if (n % 100 >= 11 && n % 100 <= 13) return "th"
	return { 1: "st", 2: "nd", 3: "rd" }[n % 10] ?? "th"
}

function toForm(rule) {
	return { text: rule.text, parts: partsFromRule(rule), durationMin: rule.duration_min, kind: rule.kind }
}

// The picked .ics as text, or null when cancelled. On web the picker hands over
// a DOM File; natively it hands over a URI that expo-file-system's File reads.
async function readPickedFile() {
	const result = await DocumentPicker.getDocumentAsync({ type: ["text/calendar", "*/*"], copyToCacheDirectory: true })
	if (result.canceled) return null
	const asset = result.assets[0]
	if (asset.file) return asset.file.text()
	return new File(asset.uri).text()
}
