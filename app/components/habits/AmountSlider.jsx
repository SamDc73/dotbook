import { useState } from "react"
import { Pressable, StyleSheet, View } from "react-native"
import { useSlide } from "../../lib/use-slide"

const THUMB = 26

// A thick bar that fills to the amount. `onSlide` follows the finger, `onEnd`
// comes once it lets go. The arrow keys and a screen reader move it a step.
export function AmountSlider({ label, value, max, step, fill, onSlide, onEnd, onStep }) {
	const [width, setWidth] = useState(0)
	const track = width - THUMB
	const share = Math.min(1, value / max)

	const slide = useSlide({
		now: true,
		onSlide: (x) => {
			const at = Math.max(0, Math.min(1, (x - THUMB / 2) / track))
			onSlide(Math.round((at * max) / step) * step)
		},
		onEnd,
	})
	function key(event) {
		const by = STEPS[event.key]
		if (by === undefined) return
		event.preventDefault()
		onStep(Math.max(0, value + by * step))
	}

	return (
		<View
			ref={slide.ref}
			{...slide.handlers}
			className="flex-1"
			style={HELD}
			onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
		>
			<Pressable
				onKeyDown={key}
				accessibilityRole="adjustable"
				accessibilityLabel={label}
				accessibilityActions={ACTIONS}
				onAccessibilityAction={({ nativeEvent }) =>
					onStep(Math.max(0, value + (nativeEvent.actionName === "increment" ? step : -step)))
				}
				aria-valuemin={0}
				aria-valuemax={max}
				aria-valuenow={value}
				className="h-cell justify-center"
			>
				<View className="h-lg overflow-hidden rounded-full bg-surface-container">
					{/* Computed layout: the fill ends under the thumb. */}
					<View
						className="h-lg flex-row justify-end rounded-full"
						style={{ width: THUMB + Math.max(0, track) * share, backgroundColor: fill }}
					>
						<View className="h-lg w-lg p-3xs">
							<View className="flex-1 rounded-full bg-surface" />
						</View>
					</View>
				</View>
			</Pressable>
		</View>
	)
}

const STEPS = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }
const ACTIONS = [{ name: "increment" }, { name: "decrement" }]
const { HELD } = StyleSheet.create({ HELD: { touchAction: "none" } })
