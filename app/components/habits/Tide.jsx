import { isKept, waterLevels } from "@dotbook/core/habits"
import { useRef, useState } from "react"
import { Platform, Pressable, StyleSheet, View } from "react-native"
import { dayLabel } from "../../lib/format"
import { waterY } from "../../lib/habitShapes"
import { sayDay } from "../../lib/sayDay"
import { useEased } from "../../lib/use-eased"
import { useSlide } from "../../lib/use-slide"
import { Text } from "../ui/Text"
import { HabitName } from "./HabitName"
import { TideDot } from "./TideDot"
import { Water } from "./Water"

const DAYS = 14
const DOT_REACH = 24 // how far from its centre a press still means the dot
const MARGIN = 29 // today's dot stands this far from the right edge, in line with the text

// Each habit as its own water. Slide along one to read its days; a tap answers
// the day under the finger. The answer rides on the line itself.
export function Tide({ rows, picked, onPress, onPick, onRemove }) {
	const [oldest, today] = [rows[0].days[DAYS - 1], rows[0].days[0]]
	return (
		<View className="pt-sm">
			{rows.map((row) => (
				<Sea
					key={row.habit.id}
					row={row}
					pickedBack={picked?.habitId === row.habit.id ? row.days.indexOf(picked.day) : null}
					onPress={onPress}
					onPick={onPick}
					onRemove={onRemove}
				/>
			))}
			<View className="flex-row justify-between px-md py-sm">
				<Text variant="label" className="text-on-surface-variant">
					{dayLabel(oldest)}
				</Text>
				<Text variant="label" className="text-on-surface-variant">
					{dayLabel(today)}
				</Text>
			</View>
		</View>
	)
}

function Sea({ row, pickedBack, onPress, onPick, onRemove }) {
	const [box, setBox] = useState(null)
	const [over, setOver] = useState(null) // the day under a mouse or a sliding finger
	const [sliding, setSliding] = useState(false)
	const slid = useRef(false) // a browser clicks where a slide ends; that click is not a tap
	const target = waterLevels(row.habit, row.ticks)
	const levels = useEased(target, target.join()).slice(-DAYS)

	const back = over ?? pickedBack ?? 0
	const active = over !== null || pickedBack !== null
	const pitch = box ? (box.width - MARGIN) / (DAYS - 0.5) : 0
	const dotX = (DAYS - 0.5 - back) * pitch

	function backAt(x) {
		return Math.max(0, Math.min(DAYS - 1, DAYS - 1 - Math.floor(x / pitch)))
	}
	const slide = useSlide({
		onSlide: (x) => {
			slid.current = true
			setSliding(true)
			setOver(backAt(x))
		},
		onEnd: () => {
			setSliding(false)
			setOver(null)
			if (over !== null) onPick(row, over)
		},
	})

	// A press from the keyboard or a screen reader has no x: it means the day shown.
	function press({ nativeEvent }) {
		if (slid.current) return
		const x = nativeEvent.locationX ?? nativeEvent.offsetX
		const onDot = x === undefined || Math.abs(x - dotX) < DOT_REACH
		setOver(null)
		onPress(row, onDot ? back : backAt(x))
	}
	function step(by) {
		onPick(row, Math.max(0, Math.min(DAYS - 1, back + by)))
	}
	function key(event) {
		const by = STEPS[event.key]
		if (by === undefined) return
		event.preventDefault()
		step(by)
	}

	return (
		<View ref={slide.ref} {...slide.handlers} className="h-water" onLayout={(e) => setBox(e.nativeEvent.layout)}>
			<Pressable
				onPressIn={() => {
					slid.current = false
				}}
				onPress={press}
				onKeyDown={key}
				onMouseMove={(event) => setOver(backAt(event.nativeEvent.offsetX))}
				onMouseLeave={() => setOver(null)}
				accessibilityRole="adjustable"
				accessibilityLabel={sayDay(row, back)}
				accessibilityActions={ACTIONS}
				onAccessibilityAction={({ nativeEvent }) => step(nativeEvent.actionName === "increment" ? -1 : 1)}
				aria-valuemin={0}
				aria-valuemax={DAYS - 1}
				aria-valuenow={DAYS - 1 - back}
				aria-valuetext={sayDay(row, back)}
				className="absolute inset-0"
				style={SCROLLS}
			>
				{box ? (
					<Water
						id={row.habit.id}
						levels={levels}
						known={row.ticks.slice(0, DAYS).reverse().map(Boolean)}
						pitch={pitch}
						width={box.width}
						height={box.height}
					/>
				) : null}
			</Pressable>
			<View className="absolute left-0 right-0 top-2xs flex-row items-center gap-sm px-md" style={PASSES}>
				<View className="flex-1 flex-row">
					<HabitName habit={row.habit} onRemove={onRemove} />
				</View>
				{active ? (
					<Text variant="label" className="text-on-surface-variant">
						{dayLabel(row.days[back])}
						{row.ticks[back] ? "" : ", empty"}
					</Text>
				) : null}
			</View>
			{box ? (
				<TideDot
					row={row}
					tick={row.ticks[back]}
					usual={back === 0 || active ? row.usual : null}
					level={levels[DAYS - 1 - back]}
					filled={isKept(row.ticks[back])}
					x={dotX}
					y={waterY(levels[DAYS - 1 - back], box.height)}
					width={box.width}
					active={active}
					lifted={sliding && TOUCH}
				/>
			) : null}
		</View>
	)
}

const TOUCH = Platform.OS !== "web" || window.matchMedia("(pointer: coarse)").matches
const STEPS = { ArrowLeft: 1, ArrowDown: 1, ArrowRight: -1, ArrowUp: -1 }
const ACTIONS = [{ name: "increment" }, { name: "decrement" }]

const { SCROLLS, PASSES } = StyleSheet.create({
	SCROLLS: Platform.select({ web: { touchAction: "pan-y" }, default: {} }),
	PASSES: { pointerEvents: "box-none" },
})
