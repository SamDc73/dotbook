import { useState } from "react"
import { Pressable, View } from "react-native"
import { useDb } from "@/db/context"
import { forgetFood, restoreFood, taughtFoods } from "../db/food"
import { useLiveQuery } from "../db/use-live-query"
import { kcal } from "../lib/format"
import { offerUndo } from "../lib/undo"
import { Text } from "./ui/Text"
import { TextAction } from "./ui/TextAction"

// What the names in this log were taught to mean, shut behind one quiet toggle.
// Tap one to forget it: its lines go back to the reading before.
export function TaughtFoods() {
	const db = useDb()
	const [shown, setShown] = useState(false)
	const foods = useLiveQuery(["taught-foods"], () => taughtFoods(db))
	if (foods.length === 0) return null

	function toggle() {
		setShown(!shown)
	}
	async function forget(food) {
		await forgetFood(db, food.id)
		offerUndo(`“${food.name}” forgotten`, () => restoreFood(db, food.id))
	}

	return (
		<View className="gap-xs">
			<TextAction onPress={toggle}>{shown ? "Hide taught foods" : `Taught foods · ${foods.length}`}</TextAction>
			{shown ? foods.map((food) => <TaughtRow key={food.id} food={food} onForget={forget} />) : null}
		</View>
	)
}

function TaughtRow({ food, onForget }) {
	function forget() {
		onForget(food)
	}
	return (
		<View className="flex-row items-baseline gap-sm">
			<Text variant="line" className="flex-1" numberOfLines={1}>
				{food.name} → {food.source === "none" ? "not food" : food.label}
			</Text>
			{food.source === "none" ? null : <Text variant="data">{kcal(food.kcal)} / 100 g</Text>}
			<Pressable onPress={forget} accessibilityRole="button" accessibilityLabel={`Forget ${food.name}`}>
				<Text variant="label" className="font-body-medium text-primary">
					Forget
				</Text>
			</Pressable>
		</View>
	)
}
