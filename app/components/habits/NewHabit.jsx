import { cleanWords } from "@dotbook/core/habits"
import { useState } from "react"
import { View } from "react-native"
import { Button } from "../ui/Button"
import { Input } from "../ui/Input"
import { Segmented } from "../ui/Segmented"
import { Text } from "../ui/Text"
import { TextAction } from "../ui/TextAction"

const KINDS = [
	{ value: "yesno", label: "Yes or no" },
	{ value: "number", label: "Number" },
	{ value: "words", label: "Words" },
]
const SCALES = ["Bad, OK, Good", "Low, Medium, High", "Awful, Bad, OK, Good, Great"]

// Names a habit; once it has a name, asks how each day is answered.
export function NewHabit({ onAdd }) {
	const [name, setName] = useState("")
	const [kind, setKind] = useState("yesno")
	const [unit, setUnit] = useState("")
	const [scale, setScale] = useState(SCALES[0])
	const words = kind === "words" ? cleanWords(scale.split(",")) : null
	const ready = name.trim() !== "" && (kind !== "words" || words !== null)

	function add() {
		if (!ready) return
		onAdd({ name, unit: kind === "number" ? unit.trim() : null, words })
		setName("")
		setKind("yesno")
		setUnit("")
		setScale(SCALES[0])
	}

	return (
		<View className="gap-sm">
			<View className="flex-row items-center gap-sm">
				<Input
					value={name}
					onChangeText={setName}
					onSubmitEditing={add}
					submitBehavior="submit"
					placeholder="New habit"
					className="flex-1"
				/>
				{name.trim() === "" ? null : (
					<Button onPress={add} disabled={!ready}>
						<Text>Add</Text>
					</Button>
				)}
			</View>
			{name.trim() === "" ? null : (
				<>
					<Segmented label="How each day is answered" options={KINDS} value={kind} onChange={setKind} />
					{kind === "number" ? (
						<Input
							value={unit}
							onChangeText={setUnit}
							onSubmitEditing={add}
							placeholder="Unit, like min or km (optional)"
						/>
					) : null}
					{kind === "words" ? (
						<View className="gap-xs">
							<Input
								value={scale}
								onChangeText={setScale}
								onSubmitEditing={add}
								accessibilityLabel="Your words, lowest first"
							/>
							<Text variant="caption" className="text-on-surface-variant">
								2 to 6 words, lowest first, with commas between. Or use:
							</Text>
							<View className="flex-row flex-wrap gap-md">
								{SCALES.filter((preset) => preset !== scale).map((preset) => (
									<TextAction key={preset} onPress={() => setScale(preset)}>
										{preset}
									</TextAction>
								))}
							</View>
						</View>
					) : null}
				</>
			)}
		</View>
	)
}
