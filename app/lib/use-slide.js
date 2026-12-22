import { useLayoutEffect, useMemo, useRef } from "react"
import { PanResponder } from "react-native"

// A sideways slide over one element, told in that element's own x. It claims the
// touch only once it moves more sideways than up or down, so a list under it still
// scrolls; `now` claims it at the first touch, for a slider.
//
//   const slide = useSlide({ onSlide: (x) => …, onEnd: () => … })
//   <View ref={slide.ref} {...slide.handlers} />

const SLOP = 8

export function useSlide({ now = false, onSlide, onEnd }) {
	const ref = useRef(null)
	const left = useRef(0)
	const callbacks = useRef({ onSlide, onEnd })
	useLayoutEffect(() => {
		callbacks.current = { onSlide, onEnd }
	})

	const { panHandlers } = useMemo(
		() =>
			PanResponder.create({
				onStartShouldSetPanResponder: () => now,
				onMoveShouldSetPanResponderCapture: (_, { dx, dy }) => Math.abs(dx) > SLOP && Math.abs(dx) > Math.abs(dy),
				onPanResponderTerminationRequest: () => false,
				onPanResponderGrant: (_, { x0 }) =>
					ref.current.measureInWindow((x) => {
						left.current = x
						callbacks.current.onSlide(x0 - x)
					}),
				onPanResponderMove: (_, { moveX }) => callbacks.current.onSlide(moveX - left.current),
				onPanResponderRelease: () => callbacks.current.onEnd(),
				onPanResponderTerminate: () => callbacks.current.onEnd(),
			}),
		[now]
	)
	return { ref, handlers: panHandlers }
}
