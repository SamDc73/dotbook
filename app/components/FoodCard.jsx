import { readCorrection } from "@dotbook/core/food"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { useDeferredValue, useState } from "react"
import { Pressable, View } from "react-native"
import { useDb } from "@/db/context"
import { foodByBarcode, forgetFood, searchFoods, teachFood } from "../db/food"
import { grams, kcal, macros } from "../lib/format"
import { offerUndo } from "../lib/undo"
import { ScanButton } from "./ScanButton"
import { Input } from "./ui/Input"
import { PRESS_INK } from "./ui/press"
import { Text } from "./ui/Text"
import { TextAction } from "./ui/TextAction"

// How many are suggested before anything is typed; typing shows every match.
const FEW = 3

// What one food in a line was read as, opened under it by a tap, and the one
// place to say otherwise. Picking anything here teaches the name: every line
// that says it, past and future, counts the new way. An amount is not corrected
// here — it is in the line, so it is edited there, and typing one says so.
//
// One field does all of it (core's readCorrection): another food's name, a
// barcode's digits, or `250 kcal / 60g`. The camera fills in the digits.
export function FoodCard({ item, onDone }) {
	const db = useDb()
	const [text, setText] = useState("")
	const typed = readCorrection(useDeferredValue(text))
	const { choices, note } = useChoices(typed, item)

	async function teach(food) {
		const id = await teachFood(db, { name: item.name, ...food })
		offerUndo(taughtMessage(item.name, food), () => forgetFood(db, id))
		onDone()
	}
	function submit() {
		if (typed.kind !== "none" && choices.length > 0) teach(asTaught(choices[0]))
	}
	function notFood() {
		teach({ source: "none" })
	}

	return (
		<View className="my-2xs gap-xs rounded-r-md border-l-2 border-primary bg-primary-wash px-md py-sm">
			<View className="gap-3xs">
				<Text variant="line">{item.label}</Text>
				<Text variant="data">{item.kcal === null ? "not known yet: name it below" : describe(item)}</Text>
			</View>
			<View className="flex-row items-center gap-xs">
				<Input
					className="flex-1"
					value={text}
					onChangeText={setText}
					onSubmitEditing={submit}
					placeholder="Name, barcode or 250 kcal / 60g"
					accessibilityLabel={`What “${item.name}” is`}
					autoCapitalize="none"
					autoCorrect={false}
				/>
				<ScanButton onScan={setText} />
			</View>
			<View>
				{choices.map((choice) => (
					<Choice key={choice.label} choice={choice} onPick={teach} />
				))}
				{note === null ? null : <Text variant="data">{note}</Text>}
			</View>
			<TextAction onPress={notFood}>Not food</TextAction>
		</View>
	)
}

// What the field offers: the packet, the numbers, or the foods a name could be
// — the item's own name until something is typed.
function useChoices(typed, item) {
	const ownName = item.name
	const code = typed.kind === "barcode" ? typed.code : null
	const name = { name: typed.name, none: ownName }[typed.kind] ?? null
	const packet = useQuery({
		queryKey: ["barcode", code],
		queryFn: () => foodByBarcode(code),
		enabled: code !== null,
	})
	const foods = useQuery({
		queryKey: ["food-search", name],
		queryFn: () => searchFoods(name),
		enabled: name !== null,
		placeholderData: keepPreviousData,
	})

	if (typed.kind === "numbers") {
		const label = `${kcal(typed.kcal)} in 100 g`
		return { choices: [{ ...typed, label: ownName, detail: label, source: "manual" }], note: null }
	}
	if (code !== null) {
		if (packet.isPending) return { choices: [], note: "looking it up…" }
		if (packet.isError) return { choices: [], note: "could not reach Open Food Facts" }
		if (packet.data === null) return { choices: [], note: "nobody has added this packet yet: type its kcal / g" }
		return { choices: [{ ...packet.data, source: "barcode" }], note: null }
	}
	if (typed.kind === "amount") return { choices: [], note: "to change how much, edit the line itself" }
	const found = foods.data ?? []
	if (typed.kind === "name") {
		return { choices: found, note: foods.isSuccess && found.length === 0 ? "nothing by that name" : null }
	}
	// What it is already read as is no choice.
	return { choices: found.filter((food) => food.label !== item.label).slice(0, FEW), note: null }
}

function Choice({ choice, onPick }) {
	function pick() {
		onPick(asTaught(choice))
	}
	return (
		<Pressable
			onPress={pick}
			accessibilityRole="button"
			className={`flex-row items-baseline gap-sm rounded-item py-2xs ${PRESS_INK}`}
		>
			<Text variant="line" className="flex-1 text-primary" numberOfLines={1}>
				{choice.label}
			</Text>
			<Text variant="data">{choice.detail ?? serving(choice)}</Text>
		</Pressable>
	)
}

// A choice as it is stored: without what only the list needed.
function asTaught({ kind: _kind, detail: _detail, ...food }) {
	return food
}

function taughtMessage(name, food) {
	if (food.source === "none") return `“${name}” is not food`
	if (food.source === "manual") return `“${name}” learned`
	return `“${name}” is ${food.label}`
}

/** `165 g · 305 kcal · P 21 · F 21 · C 2` */
function describe(item) {
	return [grams(item.grams), kcal(item.kcal), macros(item)].filter(Boolean).join(" · ")
}

/** One of it: `55 g · 102 kcal`. */
function serving({ kcal: per100, servingG }) {
	const weight = servingG ?? 100
	return `${grams(weight)} · ${kcal((per100 * weight) / 100)}`
}
