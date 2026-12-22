import { Pressable } from "react-native"
import { HIT_SLOP, PRESS_INK } from "./press"
import { Text } from "./Text"

export function TextAction({ onPress, children }) {
	return (
		<Pressable onPress={onPress} accessibilityRole="button" hitSlop={HIT_SLOP} className={`self-start ${PRESS_INK}`}>
			<Text variant="label" className="font-body-medium text-primary">
				{children}
			</Text>
		</Pressable>
	)
}
