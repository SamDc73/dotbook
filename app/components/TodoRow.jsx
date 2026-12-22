import Circle from "lucide-react-native/icons/circle"
import CircleCheck from "lucide-react-native/icons/circle-check"
import CircleDashed from "lucide-react-native/icons/circle-dashed"
import { memo, useState } from "react"
import { Pressable, View } from "react-native"
import { tap } from "../lib/haptics"
import { asTyped, whenParts } from "../lib/todoWhen"
import { TodoInput } from "./TodoInput"
import { Icon } from "./ui/Icon"
import { Text } from "./ui/Text"

// One todo on the Todos screen, and nothing it does not need: a ring, the
// words, and one quiet line saying when — only when there is a when.
//
//   tap the ring    done. It checks and the words strike for a beat before the
//                   row goes: the small finish is the reward (Amabile &
//                   Kramer's progress principle), the undo bar what makes it
//                   safe to be quick
//   tap the words   edit — the todo typed out again, read again on Enter
//   hold it         trash, with the same undo
//   tap a #tag      show only that tag
//
// Shape carries the state — an empty ring open, a checked ring done, a dashed
// ring trashed — so it survives with colour removed. Memoised: it sits in a
// list, keyed by id and date, so a repeat that moves on is a fresh row.
const FINISH_MS = 350

export const TodoRow = memo(function TodoRow({ todo, today, editing, onClose, onEdit, onSave, onCancel, onTag }) {
	const [finishing, setFinishing] = useState(false)
	const open = todo.status === "open" && !finishing

	async function finish() {
		setFinishing(true)
		tap("done")
		await new Promise((resolve) => setTimeout(resolve, FINISH_MS))
		try {
			await onClose(todo, "done")
		} catch (error) {
			// The write failed (on the web, the network): the todo is still open.
			setFinishing(false)
			throw error
		}
	}
	function trash() {
		onClose(todo, "trashed")
	}
	function edit() {
		onEdit(todo)
	}
	function save(typed) {
		onSave(todo, typed)
	}

	if (editing) {
		return (
			<View className="py-xs">
				<TodoInput initial={asTyped(todo, today)} day={today} onSubmit={save} onCancel={onCancel} autoFocus />
			</View>
		)
	}

	const { late, rest } = whenParts(todo, today)
	return (
		<View className="flex-row items-start gap-sm py-xs">
			<Pressable
				onPress={finish}
				onLongPress={trash}
				disabled={!open}
				accessibilityRole="checkbox"
				accessibilityState={{ checked: !open }}
				accessibilityLabel={`Done: ${todo.text}`}
			>
				<Icon as={glyphOf(todo.status, finishing)} className={open ? "text-outline" : "text-success"} />
			</Pressable>
			<Pressable onPress={edit} onLongPress={trash} disabled={!open} className="flex-1 gap-3xs">
				<Words text={todo.text} struck={!open} onTag={onTag} />
				{late || rest ? (
					<Text variant="data">
						{late ? (
							<Text variant="data" className="text-error">
								{late}
							</Text>
						) : null}
						{late && rest ? " · " : null}
						{rest}
					</Text>
				) : null}
			</Pressable>
		</View>
	)
})

function glyphOf(status, finishing) {
	if (finishing || status === "done") return CircleCheck
	if (status === "trashed") return CircleDashed
	return Circle
}

// The words, with each `#tag` (and `@tag`, as in the log) in primary and
// pressable. A tag stays in the text it was typed in — it is not a field.
function Words({ text, struck, onTag }) {
	return (
		<Text variant="line" className={struck ? "text-on-surface-variant line-through" : undefined}>
			{segments(text).map((part) =>
				part.tag ? (
					<Text key={part.start} variant="line" className="text-primary" onPress={() => onTag(part.tag)}>
						{part.text}
					</Text>
				) : (
					part.text
				)
			)}
		</Text>
	)
}

// The same rule as @dotbook/core/parse `extractTags`: after a space or at the start.
const TAG = /(^|\s)([#@][\w-]+)/g

/** `buy milk #errands` → plain text and tag pieces, each with where it starts. */
function segments(text) {
	const parts = []
	let at = 0
	for (const match of text.matchAll(TAG)) {
		const start = match.index + match[1].length
		if (start > at) parts.push({ start: at, text: text.slice(at, start) })
		parts.push({ start, text: match[2], tag: match[2].slice(1).toLowerCase() })
		at = start + match[2].length
	}
	if (at < text.length) parts.push({ start: at, text: text.slice(at) })
	return parts
}
