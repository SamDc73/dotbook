import { StyleSheet } from "react-native"
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg"
import { waterLine, waterY } from "../../lib/habitShapes"
import { useHabitColours } from "../../lib/use-habit-colours"

const TONES = [0, 0.5, 1]

// One habit's level over the days, coloured by height. Where nothing is `known`
// the water stops and its line turns to dots; past today it thins out.
export function Water({ id, levels, known, pitch, width, height }) {
	const { soft, vivid, outline, ground } = useHabitColours()
	const today = (levels.length - 0.5) * pitch
	const line = waterLine(levels, pitch, height)
	const [bottom, top] = [waterY(0, height), waterY(1, height)]

	return (
		<Svg width={width} height={height} style={UNTOUCHED}>
			<Defs>
				<LinearGradient id={`water-${id}`} gradientUnits="userSpaceOnUse" x1={0} x2={0} y1={bottom} y2={top}>
					{TONES.map((tone) => (
						<Stop key={tone} offset={tone} stopColor={soft(tone)} />
					))}
				</LinearGradient>
				<LinearGradient id={`edge-${id}`} gradientUnits="userSpaceOnUse" x1={0} x2={0} y1={bottom} y2={top}>
					{TONES.map((tone) => (
						<Stop key={tone} offset={tone} stopColor={vivid(tone)} />
					))}
				</LinearGradient>
				<LinearGradient id={`fade-${id}`} gradientUnits="userSpaceOnUse" x1={today} x2={width} y1={0} y2={0}>
					<Stop offset={0} stopColor={ground} stopOpacity={0} />
					<Stop offset={1} stopColor={ground} />
				</LinearGradient>
				<ClipPath id={`known-${id}`}>
					<Spans days={known} pitch={pitch} width={width} height={height} />
				</ClipPath>
				<ClipPath id={`empty-${id}`}>
					<Spans days={known.map((day) => !day)} pitch={pitch} width={width} height={height} />
				</ClipPath>
			</Defs>
			<G clipPath={`url(#known-${id})`}>
				<Path d={`${line}H${width}V${height}H0Z`} fill={`url(#water-${id})`} />
				<Path d={line} fill="none" stroke={`url(#edge-${id})`} strokeWidth={2} />
				<Rect x={today} y={0} width={width - today} height={height} fill={`url(#fade-${id})`} />
			</G>
			<Path
				d={line}
				fill="none"
				stroke={outline}
				strokeWidth={1.5}
				strokeLinecap="round"
				strokeDasharray={DOTS}
				clipPath={`url(#empty-${id})`}
			/>
		</Svg>
	)
}

/** One path over every day that is true; today's reaches the right edge. */
function Spans({ days, pitch, width, height }) {
	const last = days.length - 1
	const path = days
		.map((day, i) => (day ? `M${i * pitch} 0H${i === last ? width : (i + 1) * pitch}V${height}H${i * pitch}Z` : ""))
		.join("")
	return path ? <Path d={path} /> : <Rect width={0} height={0} />
}

const DOTS = [1, 5]
const { UNTOUCHED } = StyleSheet.create({ UNTOUCHED: { pointerEvents: "none" } })
