import { useMemo } from "react"
import { useColorScheme } from "react-native"
import { interpolateColor } from "react-native-reanimated"
import { useTokenColour } from "./use-token-colour"

// A habit day is coloured by how big it was — tertiary, primary, success — and
// an SVG gradient takes that only as a value, so the live tokens are mixed here.
//
//   const { soft, vivid } = useHabitColours()
//   <Stop stopColor={soft(dayTone(habit, ticks, tick))} />

const STOPS = [0, 0.5, 1]
const PICKED = 0.18 // how far a selected day moves from soft towards vivid

export function useHabitColours() {
	const scheme = useColorScheme()
	const softLow = useTokenColour("--color-tertiary-container")
	const softMid = useTokenColour("--color-primary-container")
	const softHigh = useTokenColour("--color-success-soft")
	const vividLow = useTokenColour("--color-tertiary")
	const vividMid = useTokenColour("--color-primary")
	const vividHigh = useTokenColour("--color-success")
	const outline = useTokenColour("--color-outline")
	const ground = useTokenColour("--color-background")

	// `scheme` is read by none of these: on the web a token is looked up while
	// rendering, and this is what renders again when the theme turns.
	return useMemo(() => {
		const soft = (tone) => interpolateColor(tone, STOPS, [softLow, softMid, softHigh], "LAB")
		const vivid = (tone) => interpolateColor(tone, STOPS, [vividLow, vividMid, vividHigh], "LAB")
		const picked = (tone) => interpolateColor(PICKED, [0, 1], [soft(tone), vivid(tone)], "LAB")
		return { scheme, soft, vivid, picked, outline, ground, proposed: vividHigh }
	}, [scheme, softLow, softMid, softHigh, vividLow, vividMid, vividHigh, outline, ground])
}
