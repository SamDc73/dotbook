import { View } from "react-native"
import { Input } from "./Input"
import { Text } from "./Text"

export function Field({ label, ...input }) {
	return (
		<View className="gap-2xs">
			<Text variant="eyebrow">{label}</Text>
			<Input accessibilityLabel={label} {...input} />
		</View>
	)
}
