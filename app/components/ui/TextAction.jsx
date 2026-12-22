import { Pressable } from "react-native"
import { Text } from "./Text"

// The quietest action there is: a label in primary, no box. For what sits at
// the edge of a list (Show closed, Move to today) rather than in a form.
export function TextAction({ onPress, children }) {
	return (
		<Pressable onPress={onPress} accessibilityRole="button" className="self-start">
			<Text variant="label" className="font-body-medium text-primary">
				{children}
			</Text>
		</Pressable>
	)
}
