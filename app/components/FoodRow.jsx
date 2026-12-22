import { memo } from "react"
import { Pressable, View } from "react-native"
import { kcal } from "../lib/format"
import { FoodCard } from "./FoodCard"
import { PRESS_ROW } from "./ui/press"
import { Text } from "./ui/Text"

// One food of the day on the Food screen: the word as it was logged and its
// calories, one quiet line. A tap opens the same card the log opens, which says
// the rest. Memoised: it sits in a list.
export const FoodRow = memo(function FoodRow({ item, open, onToggle }) {
	const known = item.kcal !== null
	function toggle() {
		onToggle(item)
	}
	return (
		<View>
			<Pressable
				onPress={toggle}
				accessibilityRole="button"
				accessibilityState={{ expanded: open }}
				className={`flex-row items-baseline gap-sm py-2xs ${PRESS_ROW}`}
			>
				<Text variant="line" className="flex-1">
					{item.name}
				</Text>
				<Text variant="data" className={known ? undefined : "text-warning"}>
					{known ? kcal(item.kcal) : "what is it?"}
				</Text>
			</Pressable>
			{open ? <FoodCard item={item} onDone={toggle} /> : null}
		</View>
	)
})
