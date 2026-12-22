import { localDay, parseLineTime } from "@dotbook/core/parse"
import { clock } from "./format"

// A line typed today without a time gets the current one, written into its text.
export function stampedNow(text, day, now = Date.now()) {
	if (text.startsWith("/") || day !== localDay(now) || parseLineTime(text, day, now).timeText !== "") {
		return { text, stampedAt: null }
	}
	return { text: `${clock(now)} ${text}`, stampedAt: now }
}
