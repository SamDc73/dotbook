import { amountText, isKept } from "@dotbook/core/habits"
import Check from "lucide-react-native/icons/check"
import { SlashGlyph } from "../icons/Glyphs"
import { Icon } from "../ui/Icon"
import { Text } from "../ui/Text"

const LONG_WORD = 6

// What a day holds, drawn inside its shape: a check, a slash, the number or the
// word. An empty day shows the usual amount faintly, if it is given one.
export function Answer({ row, tick, usual = null, className = "text-on-surface" }) {
	if (tick && !isKept(tick)) {
		return <Icon as={SlashGlyph} strokeWidth={2.6} className="h-md w-md text-error" />
	}
	const text = amountText(row.habit, tick ? tick.amount : usual)
	if (text === null) {
		return tick ? <Icon as={Check} strokeWidth={3} className="h-md w-md text-success" /> : null
	}
	return (
		<AnswerText words={row.words !== null} className={tick ? className : "text-on-surface-variant"}>
			{text}
		</AnswerText>
	)
}

/** The number in mono, or a word in the body face, a step smaller when it is long. */
export function AnswerText({ words, className, children }) {
	if (!words) {
		return (
			<Text variant="mono" className={className}>
				{children}
			</Text>
		)
	}
	const size = children.length > LONG_WORD ? "text-micro leading-micro" : "text-caption leading-caption"
	return (
		<Text numberOfLines={1} className={`font-body-medium ${size} ${className}`}>
			{children}
		</Text>
	)
}
