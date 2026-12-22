import { dayTone, isKept } from "@dotbook/core/habits"
import { Pressable, View } from "react-native"
import { sayDay } from "../../lib/sayDay"
import { useHabitColours } from "../../lib/use-habit-colours"
import { Answer } from "./Answer"
import { DashRing } from "./DashRing"

// Every day its own square, deeper in colour the bigger it was.
export function TilesLane({ row, backs, pickedBack, onPress, onHold }) {
	return (
		<View className="flex-row">
			{backs.map((back) => (
				<Pressable
					key={back}
					onPress={() => onPress(row, back)}
					onLongPress={() => onHold(row, back)}
					accessibilityRole="button"
					accessibilityLabel={sayDay(row, back)}
					className={"flex-1 px-3xs active:opacity-60"}
				>
					<Tile row={row} back={back} picked={pickedBack === back} />
				</Pressable>
			))}
		</View>
	)
}

function Tile({ row, back, picked }) {
	const { soft, outline, proposed } = useHabitColours()
	const tick = row.ticks[back]
	const asked = tick?.by === "llm"
	const dashed = asked || (!tick && back === 0)
	const filled = isKept(tick) && !asked

	return (
		<View
			className={`h-cell items-center justify-center rounded-md ${filled || dashed ? "" : GROUND[tick ? "no" : "empty"]}`}
			style={filled ? { backgroundColor: soft(dayTone(row.habit, row.ticks, tick)) } : undefined}
		>
			{dashed ? <DashRing colour={asked ? proposed : outline} radius={CORNER} /> : null}
			<Answer row={row} tick={tick} usual={back === 0 ? row.usual : null} />
			{picked ? <View className="absolute -inset-2xs rounded-lg border-2 border-on-surface" /> : null}
		</View>
	)
}

const GROUND = { no: "bg-surface-container", empty: "bg-surface-container-low" }
const CORNER = 10 // radius-md, for the drawn outline
