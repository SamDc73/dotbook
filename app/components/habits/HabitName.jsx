import { Pressable } from "react-native"
import { PRESS_INK } from "../ui/press"
import { Text } from "../ui/Text"

// A long press removes the habit; the undo bar offers it back.
export function HabitName({ habit, onRemove }) {
	return (
		<Pressable
			onLongPress={() => onRemove(habit)}
			accessibilityHint="Long press removes it"
			className={`shrink flex-row items-baseline gap-xs self-start py-2xs ${PRESS_INK}`}
		>
			<Text variant="line" numberOfLines={1} className="shrink">
				{habit.name}
			</Text>
			{habit.unit ? (
				<Text variant="label" className="text-on-surface-variant">
					{habit.unit}
				</Text>
			) : null}
		</Pressable>
	)
}
