import { useState } from "react"
import { StyleSheet, View } from "react-native"
import Svg, { Rect } from "react-native-svg"

// A dashed outline that fills its parent. Drawn, not a dashed border: the dashes
// come out one length all the way round, on every platform.

const LINE = 1.5
const DASH = 3.2

export function DashRing({ colour, radius = null }) {
	const [box, setBox] = useState(null)

	function measure({ nativeEvent: { layout } }) {
		setBox(layout)
	}

	return (
		<View className="absolute inset-0" style={UNTOUCHED} onLayout={measure}>
			{box ? <Ring width={box.width - LINE} height={box.height - LINE} radius={radius} colour={colour} /> : null}
		</View>
	)
}

function Ring({ width, height, radius, colour }) {
	const round = Math.min(radius ?? height, height / 2, width / 2)
	const length = 2 * (width + height) - (8 - 2 * Math.PI) * round
	const dash = length / (2 * Math.round(length / (2 * DASH)))
	return (
		<Svg width="100%" height="100%">
			<Rect
				x={LINE / 2}
				y={LINE / 2}
				width={width}
				height={height}
				rx={round}
				fill="none"
				stroke={colour}
				strokeWidth={LINE}
				strokeDasharray={[dash, dash]}
			/>
		</Svg>
	)
}

const { UNTOUCHED } = StyleSheet.create({ UNTOUCHED: { pointerEvents: "none" } })
