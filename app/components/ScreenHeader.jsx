import ChevronLeft from "lucide-react-native/icons/chevron-left"
import { View } from "react-native"
import { IconButton } from "./ui/IconButton"
import { Text } from "./ui/Text"

// Every screen gives a lede, so the header is the same height on all of them.
export function ScreenHeader({ title, lede, onBack = null, children = null }) {
	return (
		<View className="gap-2xs border-b border-outline-variant px-md pt-sm pb-sm wide:pt-lg">
			<View className="flex-row items-center gap-sm">
				{onBack ? <IconButton as={ChevronLeft} label="Back" onPress={onBack} className="-my-xs -ml-xs" /> : null}
				<Text variant="title" className="flex-1">
					{title}
				</Text>
				{children}
			</View>
			<Text variant="label" className="text-on-surface-variant">
				{lede}
			</Text>
		</View>
	)
}
