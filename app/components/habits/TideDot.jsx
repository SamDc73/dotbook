import { useState } from "react"
import { View } from "react-native"
import Animated, { useReducedMotion } from "react-native-reanimated"
import { useHabitColours } from "../../lib/use-habit-colours"
import { Answer } from "./Answer"
import { DashRing } from "./DashRing"

const EDGE = 16 // a wide answer stops here, in line with the text
const LIFT = 36 // clear of the finger it follows
const GLIDE_MS = 120

// The day's answer, on the line and in the line's own colour: a circle that only
// a longer word stretches.
export function TideDot({ row, tick, usual, level, filled, x, y, width, active, lifted }) {
	const { soft, vivid, outline, proposed } = useHabitColours()
	const still = useReducedMotion()
	const [wide, setWide] = useState(0)
	const asked = tick?.by === "llm"
	const dashed = !tick || asked
	const left = Math.max(EDGE, Math.min(width - EDGE - wide, x - wide / 2))
	const ring = dashed ? outline : vivid(level)

	// Every value here is computed: a place on the line, a colour off it. No height, and
	// centred on `top`, so that measuring the dot never moves it.
	return (
		<Animated.View
			style={{
				position: "absolute",
				pointerEvents: "none",
				left: 0,
				top: y,
				height: 0,
				justifyContent: "center",
				opacity: wide === 0 ? 0 : 1,
				transform: [{ translateX: left }, { translateY: lifted ? -LIFT : 0 }],
				transitionProperty: "transform",
				transitionDuration: still ? 0 : GLIDE_MS,
			}}
		>
			<View className="h-lg shrink-0" onLayout={(event) => setWide(event.nativeEvent.layout.width)}>
				{active ? (
					<View className="absolute -inset-2xs rounded-full opacity-25" style={{ backgroundColor: ring }} />
				) : null}
				<View
					className={`flex-1 min-w-lg items-center justify-center rounded-full ${filled && !dashed ? "" : "bg-background"} ${row.words && (tick || usual) ? "px-xs" : "px-3xs"} ${dashed ? "" : "border-2"}`}
					style={dashed ? undefined : { borderColor: ring, backgroundColor: filled ? soft(level) : undefined }}
				>
					{dashed ? <DashRing colour={asked ? proposed : outline} /> : null}
					<Answer row={row} tick={tick} usual={usual} />
				</View>
			</View>
		</Animated.View>
	)
}
