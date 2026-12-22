import Circle from "lucide-react-native/icons/circle"
import CircleCheck from "lucide-react-native/icons/circle-check"
import CircleDashed from "lucide-react-native/icons/circle-dashed"
import { memo, useState } from "react"
import { Pressable, View } from "react-native"
import { tap } from "../lib/haptics"
import { asTyped, whenParts } from "../lib/todoWhen"
import { TodoInput } from "./TodoInput"
import { Icon } from "./ui/Icon"
import { HIT_SLOP, PRESS_INK } from "./ui/press"
import { Text } from "./ui/Text"

// Tap the ring to finish, the words to edit, a #tag to filter; hold to trash.
// The strike shows for a beat before the row goes.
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
				hitSlop={HIT_SLOP}
				className={PRESS_INK}
				accessibilityRole="checkbox"
				accessibilityState={{ checked: !open }}
				accessibilityLabel={`Done: ${todo.text}`}
			>
				<Icon as={glyphOf(todo.status, finishing)} className={open ? "text-outline" : "text-success"} />
			</Pressable>
			<Pressable onPress={edit} onLongPress={trash} disabled={!open} className={`flex-1 gap-3xs ${PRESS_INK}`}>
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
