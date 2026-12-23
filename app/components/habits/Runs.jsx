import { amountText, dayTone, isKept } from "@dotbook/core/habits"
import { useState } from "react"
import { Pressable, StyleSheet, View } from "react-native"
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg"
import { barHalf, barsPath, inBar } from "../../lib/habitShapes"
import { sayDay } from "../../lib/sayDay"
import { useEased } from "../../lib/use-eased"
import { useHabitColours } from "../../lib/use-habit-colours"
import { Answer, AnswerText } from "./Answer"
import { DashRing } from "./DashRing"

const INSET = 3 // between the end of a bar and the edge of its day
// Hard edges at both ends of the picked day: the bar's own path, filled for that day only.
const ONE_DAY = [
	["before", 0, 0],
	["start", 0, 1],
	["end", 1, 1],
	["after", 1, 0],
]
const FADE = 13 // how far a bar from before the first day takes to appear

// Days in a row join into one bar, thicker and deeper in colour on bigger days.
// The answers sit in it; the same word twice in a row is written once.
export function RunsLane({ row, backs, width, pickedBack, onPress, onHold }) {
	const [height, setHeight] = useState(0)

	function measure({ nativeEvent: { layout } }) {
		setHeight(layout.height)
	}

	return (
		<View className="h-lane" onLayout={measure}>
			{width > 0 && height > 0 ? (
				<Bars row={row} backs={backs} width={width} height={height} pickedBack={pickedBack} />
			) : null}
			<View className="absolute inset-0 flex-row">
				{backs.map((back) => (
					<Pressable
						key={back}
						onPress={() => onPress(row, back)}
						onLongPress={() => onHold(row, back)}
						hitSlop={REACH}
						accessibilityRole="button"
						accessibilityLabel={sayDay(row, back)}
						className={"h-lane flex-1 items-center justify-center active:opacity-60"}
					>
						<Day row={row} back={back} picked={pickedBack === back} />
					</Pressable>
				))}
			</View>
			{row.words ? <Words row={row} backs={backs} /> : null}
		</View>
	)
}

function Bars({ row, backs, width, height, pickedBack }) {
	const { soft, picked } = useHabitColours()
	const column = width / backs.length
	const ticks = [backs.length, ...backs].map((back) => row.ticks[back] ?? null)
	const target = ticks.map((tick) => barHalf(row, tick, height))
	const halves = useEased(target, target.join())
	const live = ticks.map(inBar)
	const path = barsPath({ halves, live, column, height, inset: INSET })
	const tones = ticks.slice(1).map((tick) => (isKept(tick) ? dayTone(row.habit, row.ticks, tick) : null))
	// Android's gradient takes stops only: a null among its children throws.
	const enters = live[0] && live[1]
	const fadeIn = enters
		? [
				[0, tones[0], 0],
				[FADE / width, tones[0]],
			]
		: []
	const stops = [...fadeIn, ...barStops(tones)]
	const id = `bar-${row.habit.id}`
	const shaded = pickedBack !== null && inBar(row.ticks[pickedBack])
	const from = backs.indexOf(pickedBack) * column
	const shade = shaded ? picked(dayTone(row.habit, row.ticks, row.ticks[pickedBack])) : undefined

	return (
		<Svg width={width} height={height} style={LAYER.under}>
			<Defs>
				<LinearGradient id={id} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={width} y2={0}>
					{stops.map(([at, tone, opacity = 1]) => (
						<Stop key={at} offset={at} stopColor={soft(tone)} stopOpacity={opacity} />
					))}
				</LinearGradient>
				<LinearGradient id={`${id}-day`} gradientUnits="userSpaceOnUse" x1={from} y1={0} x2={from + column} y2={0}>
					{ONE_DAY.map(([side, at, opacity]) => (
						<Stop key={side} offset={at} stopColor={shade} stopOpacity={opacity} />
					))}
				</LinearGradient>
			</Defs>
			<Path d={path} fill={`url(#${id})`} />
			{shaded ? <Path d={path} fill={`url(#${id}-day)`} /> : null}
		</Svg>
	)
}

/** `[offset, tone]` at the middle of each day, held flat up to the end of its bar. */
function barStops(tones) {
	const stops = []
	for (const [i, tone] of tones.entries()) {
		if (tone !== null) {
			stops.push([(i + 0.5) / tones.length, tone])
			continue
		}
		if (i > 0 && tones[i - 1] !== null) stops.push([(i + 0.001) / tones.length, tones[i - 1]])
		if (i < tones.length - 1 && tones[i + 1] !== null) stops.push([(i + 0.999) / tones.length, tones[i + 1]])
	}
	return stops
}

function Day({ row, back, picked }) {
	const { outline, proposed } = useHabitColours()
	const tick = row.ticks[back]
	if (inBar(tick)) {
		const plain = amountText(row.habit, tick.amount) === null
		return plain || row.words ? null : <Answer row={row} tick={tick} />
	}
	const asked = tick?.by === "llm"
	if (asked || picked || (!tick && back === 0)) {
		return (
			<View
				className={`h-lg min-w-xl items-center justify-center rounded-full ${row.words ? "px-2xs" : ""} ${picked ? "bg-surface-container-highest" : ""}`}
			>
				{picked ? null : <DashRing colour={asked ? proposed : outline} />}
				<Answer row={row} tick={tick} usual={back === 0 ? row.usual : null} />
			</View>
		)
	}
	return tick ? <Answer row={row} tick={tick} /> : <View className="h-2xs w-2xs rounded-full bg-outline" />
}

function Words({ row, backs }) {
	const share = 100 / backs.length
	return (
		<View className="absolute inset-0" style={LAYER.over}>
			{sameInARow(row, backs).map(({ at, days, word }) => (
				// Computed layout: a label spans the days it speaks for.
				<View
					key={at}
					className="absolute top-0 h-lane items-center justify-center"
					style={{ left: `${at * share}%`, width: `${days * share}%` }}
				>
					<AnswerText words className="text-on-surface">
						{word}
					</AnswerText>
				</View>
			))}
		</View>
	)
}

function sameInARow(row, backs) {
	const spans = []
	for (const [at, back] of backs.entries()) {
		const tick = row.ticks[back]
		const word = inBar(tick) ? amountText(row.habit, tick.amount) : null
		if (word === null) continue
		const last = spans.at(-1)
		if (last && last.word === word && last.at + last.days === at) last.days += 1
		else spans.push({ at, days: 1, word })
	}
	return spans
}

// Up and down only: sideways the next day begins.
const REACH = { top: 6, bottom: 8 }

const LAYER = StyleSheet.create({
	under: { position: "absolute", pointerEvents: "none" },
	over: { pointerEvents: "none" },
})
