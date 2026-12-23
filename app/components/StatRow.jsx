import { View } from "react-native"
import { Text } from "./ui/Text"

// One line of the correlations and with-vs-without sections: what was
// compared on the left, the figure on the right, or under it when both are long.
export function StatRow({ label, value }) {
	return (
		<View className="flex-row flex-wrap items-baseline justify-between gap-x-sm gap-y-2xs border-t border-outline-variant pt-sm">
			<Text variant="line">{label}</Text>
			<Text variant="data">{value}</Text>
		</View>
	)
}
