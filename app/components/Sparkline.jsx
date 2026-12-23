import { useState } from "react"
import { View } from "react-native"
import { BarChart } from "react-native-gifted-charts"
import { format } from "../db/analysis"
import { useTokenColour } from "../lib/use-token-colour"
import { Text } from "./ui/Text"

// One series as bars, drawn by react-native-gifted-charts. A null day is an
// invisible bar: a gap, not a zero, because "no observation" and "zero" are
// different facts and the gap keeps every day in its place.
//
// The bar colour is the one value that must reach the chart as JavaScript;
// it comes through useTokenColour, the sanctioned live-variable hook.
const HEIGHT = 48
const GAP = 0.28 // of a day's width, left empty after its bar

export function Sparkline({ series }) {
	const { label, bars, format: kind } = series
	const primary = useTokenColour("--color-primary")
	const [width, setWidth] = useState(0)
	const day = width / bars.length

	// A habit's 7-day average can be all null while its days are not (fewer than
	// seven observed yet): the chart stays empty and the stats line says so.
	const present = bars.filter((value) => value !== null)
	const max = present.length === 0 ? null : Math.max(...present)
	const min = present.length === 0 ? null : Math.min(...present)
	const last = present.at(-1) ?? null

	const data = bars.map((value) => (value === null ? GAP_BAR : { value, frontColor: primary }))

	return (
		<View className="gap-2xs border-t border-outline-variant pt-sm">
			<Text variant="label" className="font-body-medium">
				{label}
			</Text>
			{/* Computed layout: the days share the panel's width, however many they are. */}
			<View style={{ height: HEIGHT }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
				{width > 0 ? (
					<BarChart
						data={data}
						height={HEIGHT}
						width={width}
						maxValue={max === null || max === 0 ? 1 : max}
						barWidth={day * (1 - GAP)}
						spacing={day * GAP}
						initialSpacing={0}
						endSpacing={0}
						barBorderRadius={1}
						hideAxesAndRules
						hideYAxisText
						disableScroll
						disablePress
					/>
				) : null}
			</View>
			<Text variant="data">
				min {format(kind, min)} · max {format(kind, max)} · last {format(kind, last)}
			</Text>
		</View>
	)
}

const GAP_BAR = { value: 0, frontColor: "transparent" }
