import { parseTodo } from "@dotbook/core/parse"
import { useState } from "react"
import { View } from "react-native"
import { clock, dayLabel } from "../lib/format"
import { Input } from "./ui/Input"
import { Text } from "./ui/Text"

// The one field a todo is typed into, Todoist's quick add: the words, and
// around them when — `call mum fri 5pm`, `water plants every 3 days`,
// `#errands` anywhere. Adding and editing share it; an edit opens with the
// todo typed out again (lib/todoWhen.js `asTyped`).
//
// What it understood shows under it while you type, before Enter commits it —
// never applied silently (AGENTS.md) — and only when it understood something:
// a plain line needs no echo. Nothing recognised means no date: the queue.
//
// `onSubmit(todo)` gets parseTodo's result with that rule applied; `clearOnSubmit`
// keeps the field open and empty for the next one, the way a list is dumped.
export function TodoInput({ initial = "", day, onSubmit, onCancel, clearOnSubmit = false, ...props }) {
	const [text, setText] = useState(initial)
	const todo = read(text, day)

	function submit() {
		if (todo.text === "") return
		onSubmit(todo)
		if (clearOnSubmit) setText("")
	}
	// Web only: Escape lets an edit go.
	function keyPress(event) {
		if (event.nativeEvent.key === "Escape") onCancel?.()
	}

	return (
		<View className="gap-2xs">
			<Input
				value={text}
				onChangeText={setText}
				onSubmitEditing={submit}
				onKeyPress={keyPress}
				onBlur={onCancel}
				submitBehavior="submit"
				{...props}
			/>
			{todo.when !== "" ? (
				<Text variant="data" className="px-sm">
					→ {understood(todo)}
				</Text>
			) : null}
		</View>
	)
}

// The Todos screen's rule on top of the grammar: a line with no date phrase
// goes to the queue (`/todo` in the log gives it the day it was typed on).
function read(text, day) {
	const todo = parseTodo(text, { day })
	return todo.when === "" ? { ...todo, dueOn: null } : todo
}

// `Fri 13 Nov · 5:00 pm`, `↻ every mon`, `Queue`.
function understood(todo) {
	if (todo.dueString) return `↻ ${todo.dueString}`
	if (todo.dueOn === null) return "Queue"
	const day = dayLabel(todo.dueOn)
	return todo.dueAt === null ? day : `${day} · ${clock(todo.dueAt)}`
}
