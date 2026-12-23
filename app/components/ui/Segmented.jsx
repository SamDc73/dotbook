import { Pressable, View } from "react-native"
import { cn } from "./cn"
import { PRESS_INK } from "./press"
import { Text } from "./Text"

// One choice out of a few, all in view. An option may bring its own `fill`, a
// colour computed from live tokens, to wear while it is the chosen one.
export function Segmented({ label, options, value, onChange }) {
	return (
		<View
			accessibilityRole="radiogroup"
			accessibilityLabel={label}
			className="flex-row gap-3xs rounded-md bg-surface-container p-3xs"
		>
			{options.map((option) => {
				const chosen = option.value === value
				return (
					<Pressable
						key={option.value}
						accessibilityRole="radio"
						accessibilityState={{ checked: chosen }}
						aria-checked={chosen}
						onPress={() => onChange(option.value)}
						className={cn(
							"min-h-cell flex-1 items-center justify-center rounded-chip px-2xs",
							PRESS_INK,
							chosen && !option.fill && "bg-surface"
						)}
						style={chosen && option.fill ? { backgroundColor: option.fill } : undefined}
					>
						<Text variant="line" numberOfLines={1} className={chosen ? "font-body-medium" : "text-on-surface-variant"}>
							{option.label}
						</Text>
					</Pressable>
				)
			})}
		</View>
	)
}
