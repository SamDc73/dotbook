import { Pressable } from "react-native"
import { cn } from "./cn"
import { Icon } from "./Icon"
import { HIT_SLOP, PRESS_ROW } from "./press"

// At a screen's edge give it `-mr-xs` (or `-ml-xs`): the glyph then lines up with
// the text's edge and only the pressed circle reaches past it.
export function IconButton({ as, label, className, iconClassName = "text-on-surface-variant", ...props }) {
	return (
		<Pressable
			accessibilityRole="button"
			accessibilityLabel={label}
			hitSlop={HIT_SLOP}
			className={cn("rounded-full p-xs", PRESS_ROW, className)}
			{...props}
		>
			<Icon as={as} className={iconClassName} />
		</Pressable>
	)
}
