import { extractTags, localDay } from "@dotbook/core/parse"
import { useCallback, useState } from "react"
import { SectionList, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useDb } from "@/db/context"
import { KeyboardAvoidingView } from "../../components/KeyboardAvoidingView"
import { RecurringSection } from "../../components/RecurringSection"
import { ScreenHeader } from "../../components/ScreenHeader"
import { TodoInput } from "../../components/TodoInput"
import { TodoRow } from "../../components/TodoRow"
import { Badge } from "../../components/ui/Badge"
import { Text } from "../../components/ui/Text"
import { TextAction } from "../../components/ui/TextAction"
import { addTodo, closedTodos, closeTodo, openTodos, reopenTodo, setDueOn, updateTodo } from "../../db/todos"
import { useLiveQuery } from "../../db/use-live-query"
import { offerUndo } from "../../lib/undo"
import { useToday } from "../../lib/use-today"

// Todos the Todoist way, and no further: one field that reads `call mum fri
// 5pm`, `water plants every 3 days`, `#errands`; a list that is a ring, the
// words and when. What it leans on, quietly:
//
// - Capture first. A thought written down stops nagging (Masicampo & Baumeister
//   2011), so the field never asks a question: Enter, and it is in. No date
//   means the queue, which asks nothing of you.
// - Today is the list. Overdue sits on top of it, then today; what is later
//   and what is undated sit below, out of the way — fewer open choices, less
//   to weigh (Hick's law, choice overload).
// - Late without shame. Shame makes people quit the list, not the task, so
//   overdue is one quiet word and one tap moves it all to today — a fresh
//   start (Dai, Milkman & Riis 2014), still a person's decision.
// - A time is a plan. "fri 5pm" rings then; an if-then plan is the best-
//   evidenced nudge there is (Gollwitzer & Sheeran 2006).
// - Progress you can see. The header counts down what is left today and
//   says when it is clear (goal gradient; the peak-end rule).
export default function Todos() {
	const db = useDb()
	const insets = useSafeAreaInsets()
	const day = useToday()
	const [editingId, setEditingId] = useState(null)
	const [showClosed, setShowClosed] = useState(false)
	const [tag, setTag] = useState(null)

	const open = useLiveQuery(["todos", "open", day], () => openTodos(db, day))
	const closed = useLiveQuery(["todos", "closed"], () => closedTodos(db))

	const shown = tag === null ? open : open.filter((todo) => tagged(todo, tag))
	const late = shown.filter((todo) => todo.days_late > 0)
	const sections = [
		{ key: "late", title: "Overdue", data: late },
		{ key: "today", title: "Today", data: shown.filter((todo) => todo.due_on === day) },
		{ key: "upcoming", title: "Upcoming", data: shown.filter((todo) => todo.due_on > day) },
		{ key: "queue", title: "Queue", data: shown.filter((todo) => todo.due_on === null) },
		{ key: "closed", title: "Closed", data: showClosed ? closed : [] },
	].filter((section) => section.data.length > 0)

	const left = open.filter((todo) => todo.due_on !== null && todo.due_on <= day).length
	const doneToday = closed.filter((todo) => todo.status === "done" && localDay(todo.closed_at) === day).length

	// Stable handlers: TodoRow is memoised. Nothing they need is closed over
	// but the database and the day.
	const close = useCallback(
		async (todo, status) => {
			const lineId = await closeTodo(db, todo, status, day)
			offerUndo(status === "done" ? "Todo done" : "Todo trashed", () => reopenTodo(db, todo, lineId))
		},
		[db, day]
	)
	const startEditing = useCallback((todo) => setEditingId(todo.id), [])
	const stopEditing = useCallback(() => setEditingId(null), [])
	const save = useCallback(
		(todo, typed) => {
			setEditingId(null)
			updateTodo(db, todo, typed)
		},
		[db]
	)
	const filter = useCallback((name) => setTag(name), [])

	function add(typed) {
		addTodo(db, typed)
	}
	function clearTag() {
		setTag(null)
	}
	function toggleClosed() {
		setShowClosed((shown) => !shown)
	}
	async function lateToToday() {
		const moved = late
		for (const todo of moved) await setDueOn(db, todo.id, day)
		offerUndo(`${moved.length} moved to today`, async () => {
			for (const todo of moved) await setDueOn(db, todo.id, todo.due_on)
		})
	}

	function renderItem({ item }) {
		return (
			<TodoRow
				todo={item}
				today={day}
				editing={item.id === editingId}
				onClose={close}
				onEdit={startEditing}
				onSave={save}
				onCancel={stopEditing}
				onTag={filter}
			/>
		)
	}
	function renderSectionHeader({ section }) {
		return (
			<View className="flex-row items-baseline justify-between bg-background pt-md pb-2xs">
				<Text variant="eyebrow">{section.title}</Text>
				{section.key === "late" ? <TextAction onPress={lateToToday}>Move to today</TextAction> : null}
			</View>
		)
	}

	return (
		<KeyboardAvoidingView
			behavior="padding"
			className="flex-1 bg-background"
			style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
		>
			<ScreenHeader title="Todos" lede={progress(left, doneToday)}>
				{tag !== null ? (
					<Badge variant="primary" onPress={clearTag} accessibilityLabel={`Show all, not only #${tag}`}>
						#{tag} ×
					</Badge>
				) : null}
			</ScreenHeader>
			<SectionList
				sections={sections}
				keyExtractor={keyOf}
				renderItem={renderItem}
				renderSectionHeader={renderSectionHeader}
				contentContainerClassName="px-md"
				keyboardShouldPersistTaps="handled"
				ListEmptyComponent={
					<Text variant="line" className="pt-md text-on-surface-variant">
						{tag === null
							? "Nothing open. Type it the way you would say it: call mum fri 5pm, water plants every 3 days."
							: `Nothing open with #${tag}.`}
					</Text>
				}
				ListFooterComponent={
					<RecurringSection>
						{closed.length > 0 ? (
							<TextAction onPress={toggleClosed}>{showClosed ? "Hide closed" : "Show closed"}</TextAction>
						) : null}
					</RecurringSection>
				}
			/>
			<View className="border-t border-outline-variant bg-surface px-md py-sm">
				<TodoInput day={day} onSubmit={add} clearOnSubmit placeholder="call mum fri 5pm" />
			</View>
		</KeyboardAvoidingView>
	)
}

// Id and date: a repeating todo that moves on is a new row, not a checked one.
function keyOf(todo) {
	return `${todo.id}:${todo.due_on}`
}

function tagged(todo, name) {
	return extractTags(todo.text).some((item) => item.name === name)
}

// `3 left today · 2 done`, `Today is clear · 4 done` — nothing when there is nothing to count.
function progress(left, done) {
	if (left === 0 && done === 0) return null
	if (left === 0) return `Today is clear · ${done} done`
	if (done === 0) return `${left} left today`
	return `${left} left today · ${done} done`
}
