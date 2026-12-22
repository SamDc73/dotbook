import { parseCommand } from "@dotbook/core/parse"
import CircleStop from "lucide-react-native/icons/circle-stop"
import { useEffect, useState } from "react"
import { Pressable, View } from "react-native"
import { countdown } from "../lib/format"
import { gutter } from "../lib/gutter"
import { IconButton } from "./ui/IconButton"
import { Text } from "./ui/Text"

// Remaining time is ts_end − now, recomputed from the row, never held anywhere else.
export function TimerLine({ entry, onStop, onAbandon }) {
	const [now, setNow] = useState(Date.now)
	const running = now < entry.ts_end

	useEffect(() => {
		if (!running) return
		const tick = setInterval(() => setNow(Date.now()), 1000)
		return () => clearInterval(tick)
	}, [running])

	const total = entry.ts_end - entry.ts_start
	const elapsed = Math.min(now, entry.ts_end) - entry.ts_start
	const fraction = total > 0 ? elapsed / total : 1

	function stop() {
		onStop(entry)
	}
	function abandon() {
		onAbandon(entry)
	}

	return (
		<View className={gutter(entry.ts_start)}>
			<Pressable
				onLongPress={abandon}
				className="relative my-2xs overflow-hidden rounded-md border border-primary-line bg-surface"
			>
				{/* A computed layout value, the one style here that is not a token. */}
				<View className="absolute bottom-0 left-0 top-0 bg-primary-wash" style={{ width: `${fraction * 100}%` }} />
				<View className="flex-row items-center gap-sm px-sm py-xs">
					<Text variant="mono" className="text-primary">
						{running ? countdown(entry.ts_end - now) : "done"}
					</Text>
					<Text variant="line" className="flex-1 text-on-surface-variant">
						{labelOf(entry.text)}
					</Text>
					{running ? (
						<IconButton
							as={CircleStop}
							label="Stop timer"
							onPress={stop}
							className="-my-2xs -mr-xs"
							iconClassName="text-primary"
						/>
					) : null}
				</View>
			</Pressable>
		</View>
	)
}

function labelOf(text) {
	const command = parseCommand(text)
	return command?.name === "timer" ? `${command.rest} min timer` : text
}
