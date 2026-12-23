import { useState } from "react"
import { View } from "react-native"
import { weekday } from "../../lib/format"
import { Text } from "../ui/Text"
import { HabitName } from "./HabitName"

const DAYS = 7
const WIDE = 560 // from here on two weeks fit, at the same size

// Days across, habits down: what Runs and Tiles share. `Lane` draws one habit's
// days; `backs` says which, as days before today, oldest first.
export function Week({ rows, Lane, picked, onPress, onHold, onRemove }) {
	const [width, setWidth] = useState(0)
	const count = width >= WIDE ? 2 * DAYS : DAYS
	const backs = Array.from({ length: count }, (_, i) => count - 1 - i)

	function measure({ nativeEvent: { layout } }) {
		setWidth(layout.width)
	}

	return (
		<View className="px-md pt-sm">
			<View className="-mx-3xs gap-sm" onLayout={measure}>
				<View className="flex-row">
					{backs.map((back) => (
						<DayName
							key={back}
							day={rows[0].days[back]}
							today={back === 0}
							picked={picked?.day === rows[0].days[back]}
						/>
					))}
				</View>
				{rows.map((row) => (
					<View key={row.habit.id}>
						<View className="px-3xs">
							<HabitName habit={row.habit} onRemove={onRemove} />
						</View>
						<Lane
							row={row}
							backs={backs}
							width={width}
							pickedBack={picked?.habitId === row.habit.id ? row.days.indexOf(picked.day) : null}
							onPress={onPress}
							onHold={onHold}
						/>
					</View>
				))}
			</View>
		</View>
	)
}

function DayName({ day, today, picked }) {
	const colour = dayColour(today, picked)
	return (
		<View className="flex-1 px-3xs">
			<View className="items-center py-2xs">
				{picked ? <View className="absolute inset-0 rounded-md bg-inverse-surface" /> : null}
				<Text variant="caption" className={colour ?? "text-on-surface-variant"}>
					{weekday(day)}
				</Text>
				<Text variant="mono" className={colour ?? "text-on-surface"}>
					{Number(day.slice(8))}
				</Text>
			</View>
		</View>
	)
}

function dayColour(today, picked) {
	if (picked) return "text-inverse-on-surface"
	return today ? "text-primary" : null
}
