import { View } from "react-native"
import { HABIT_VIEWS, useHabitsView } from "../lib/use-habits-view"
import { Segmented } from "./ui/Segmented"
import { Text } from "./ui/Text"

// Settings → Habits: how the Habits screen is drawn, on this device.
export function HabitsViewSection() {
	const [view, setView] = useHabitsView()
	return (
		<View className="gap-sm">
			<Segmented label="Habits view" options={HABIT_VIEWS} value={view} onChange={setView} />
			<Text variant="caption" className="text-on-surface-variant">
				{HABIT_VIEWS.find((option) => option.value === view)?.about}
			</Text>
		</View>
	)
}
