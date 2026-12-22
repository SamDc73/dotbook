import { daySize, dayTone, habitKind, isKept } from "@dotbook/core/habits"
import { useState } from "react"
import { View } from "react-native"
import { dayLabel } from "../../lib/format"
import { useHabitColours } from "../../lib/use-habit-colours"
import { Input } from "../ui/Input"
import { Segmented } from "../ui/Segmented"
import { Text } from "../ui/Text"
import { TextAction } from "../ui/TextAction"
import { AmountSlider } from "./AmountSlider"

// The day that is picked, answered in full: its word, its number, or yes, no and
// empty. `onDraft` shows an amount while it is being slid; `onAnswer` keeps it.
export function DayDock({ row, back, onDraft, onAnswer, onClose }) {
	const { habit } = row
	const tick = row.ticks[back]
	const Editor = EDITORS[habitKind(habit)]
	return (
		<View className="gap-2xs">
			<View className="flex-row items-baseline gap-xs">
				<Text variant="label" numberOfLines={1} className="shrink">
					{habit.name}
				</Text>
				<Text variant="label" className="flex-1 text-on-surface-variant">
					{dayLabel(row.days[back])}
				</Text>
				<TextAction onPress={onClose}>Done</TextAction>
			</View>
			{tick?.by === "llm" && tick.reasoning ? (
				<Text variant="data">Proposed from your log: {tick.reasoning}</Text>
			) : null}
			<Editor key={`${habit.id}|${back}`} row={row} tick={tick} onDraft={onDraft} onAnswer={onAnswer} />
		</View>
	)
}

function YesNo({ row, tick, onAnswer }) {
	const { soft } = useHabitColours()
	const options = [
		{ value: "kept", label: "Yes", fill: soft(1) },
		{ value: "broken", label: "No" },
		{ value: "", label: "Empty" },
	]
	return (
		<Segmented
			label={row.habit.name}
			options={options}
			value={tick?.value ?? ""}
			onChange={(value) => onAnswer(value === "" ? null : { value, amount: null })}
		/>
	)
}

function Words({ row, tick, onAnswer }) {
	const { soft } = useHabitColours()
	const options = row.words.map((label, i) => {
		const answer = { value: "kept", amount: i + 1 }
		return { value: i + 1, label, fill: soft(daySize(row.habit, row.ticks, answer)) }
	})
	return (
		<Segmented
			label={row.habit.name}
			options={options}
			value={tick?.amount ?? null}
			onChange={(amount) => onAnswer({ value: "kept", amount })}
		/>
	)
}

function Amount({ row, tick, onDraft, onAnswer }) {
	const { vivid } = useHabitColours()
	const [typed, setTyped] = useState(null) // null while nothing is being typed
	const amount = tick?.amount ?? 0
	// Fixed while the day is open, so the bar does not rescale under the finger.
	const [{ max, step }] = useState(() => reach(row.ticks))

	function answer(number) {
		return number > 0 ? { value: "kept", amount: number } : { value: "broken", amount: null }
	}
	function keepTyped() {
		if (typed === null) return
		const number = Number(typed.replace(",", "."))
		if (typed.trim() === "") onAnswer(null)
		else if (Number.isFinite(number)) onAnswer(answer(number))
		setTyped(null)
	}

	return (
		<View className="flex-row items-center gap-md">
			<AmountSlider
				label={`${row.habit.name}, amount`}
				value={amount}
				max={max}
				step={step}
				fill={vivid(dayTone(row.habit, row.ticks, tick))}
				onSlide={(number) => onDraft(answer(number))}
				onEnd={() => onAnswer(answer(amount))}
				onStep={(number) => onAnswer(answer(number))}
			/>
			<View className="flex-row items-center gap-xs">
				<Input
					value={typed ?? (amount > 0 ? String(amount) : "")}
					onChangeText={setTyped}
					onBlur={keepTyped}
					onSubmitEditing={keepTyped}
					placeholder={plainAnswer(tick)}
					accessibilityLabel="Type the exact amount"
					keyboardType="decimal-pad"
					selectTextOnFocus
					className="w-2xl font-mono-medium"
				/>
				{row.habit.unit ? (
					<Text variant="label" className="text-on-surface-variant">
						{row.habit.unit}
					</Text>
				) : null}
			</View>
		</View>
	)
}

function plainAnswer(tick) {
	if (!tick) return "–"
	return isKept(tick) ? "yes" : "no"
}

/** The slider's end, half again past the biggest day, and its step. */
function reach(ticks) {
	const biggest = Math.max(0, ...ticks.map((tick) => tick?.amount ?? 0)) * 1.5
	const step = biggest > 45 ? 5 : 1
	return { max: Math.max(10, Math.ceil(biggest / step) * step), step }
}

const EDITORS = { yesno: YesNo, words: Words, number: Amount }
