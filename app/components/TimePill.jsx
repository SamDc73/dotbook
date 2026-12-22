import { View } from "react-native"
import { clockColumn, rangeParts } from "../lib/format"
import { hourOf } from "../lib/gutter"
import { Text } from "./ui/Text"

// Each time takes its own hour's tint, never a semantic colour: a time cannot be
// misread as a state. tokens.css decides what the tint looks like in each theme.
export function TimePill({ tsStart, tsEnd = null }) {
	const hour = hourOf(tsStart)
	const { start, end } = tsEnd === null ? { start: clockColumn(tsStart), end: null } : rangeParts(tsStart, tsEnd)
	return (
		<View className={`flex-row items-center gap-2xs rounded-chip px-xs py-3xs bg-hour-${hour}-pill`}>
			<Text variant="mono" className={`text-hour-${hour}-on-pill`}>
				{start}
			</Text>
			{end === null ? null : (
				<>
					<Text variant="mono" className={`text-hour-${hour}-on-pill opacity-60`}>
						→
					</Text>
					<Text variant="mono" className={`text-hour-${hourOf(tsEnd)}-on-pill`}>
						{end}
					</Text>
				</>
			)}
		</View>
	)
}
