import { memo } from "react"
import { Pressable, View } from "react-native"
import { grams, kcal, litres } from "../lib/format"
import { FoodCard } from "./FoodCard"
import { Text } from "./ui/Text"

// One food of the day on the Food screen: the words as they were logged, what
// they were read as, and what that comes to. A tap opens the same card the log
// opens. Memoised: it sits in a list.
export const FoodRow = memo(function FoodRow({ item, open, onToggle }) {
	function toggle() {
		onToggle(item)
	}
	return (
		<View>
			<Pressable
				onPress={toggle}
				accessibilityRole="button"
				accessibilityState={{ expanded: open }}
				className="flex-row items-baseline gap-sm px-md py-xs active:bg-surface-container"
			>
				<View className="flex-1 gap-3xs">
					<Text variant="line">{item.name}</Text>
					<Text variant="caption" className="text-on-surface-variant" numberOfLines={1}>
						{readAs(item)}
					</Text>
				</View>
				<Text variant="mono" className={item.kcal === null ? "text-warning" : undefined}>
					{amount(item)}
				</Text>
			</Pressable>
			{open ? (
				<View className="px-md pb-xs">
					<FoodCard item={item} onDone={toggle} />
				</View>
			) : null}
		</View>
	)
})

function readAs(item) {
	if (item.kcal === null) return "what is it?"
	if (item.source === "typed") return "as written"
	// Water says its millilitres already.
	return item.grams === null || item.waterMl > 0 ? item.label : `${item.label} · ${grams(item.grams)}`
}

function amount(item) {
	if (item.kcal === null) return "?"
	return item.waterMl > 0 ? litres(item.waterMl) : kcal(item.kcal)
}
