import { useEffect, useRef, useState } from "react"
import { useReducedMotion } from "react-native-reanimated"

// An array of numbers that glides to its new values: a shape drawn from it
// swells instead of jumping. Pass a `key` that names the values.

const EASE_MS = 420

export function useEased(target, key) {
	const still = useReducedMotion()
	const [shown, setShown] = useState(target)
	const from = useRef(target)

	// biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for the contents of `target`
	useEffect(() => {
		const start = from.current
		const end = target
		if (still || start.length !== end.length) {
			from.current = end
			setShown(end)
			return
		}
		if (start.every((value, i) => value === end[i])) return
		const began = performance.now()
		let frame = requestAnimationFrame(function step(now) {
			const left = 1 - Math.min(1, Math.max(0, now - began) / EASE_MS)
			const next = end.map((value, i) => value + (start[i] - value) * left ** 3)
			from.current = next
			setShown(next)
			if (left > 0) frame = requestAnimationFrame(step)
		})
		return () => cancelAnimationFrame(frame)
	}, [key, still])

	return shown.length === target.length ? shown : target
}
