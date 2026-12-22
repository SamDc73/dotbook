import ChevronLeft from "lucide-react-native/icons/chevron-left"
import { View } from "react-native"
import { IconButton } from "./ui/IconButton"
import { Text } from "./ui/Text"

// Every screen gives a lede, so the header is the same height on all of them.
export function ScreenHeader({ title, lede, onBack = null, children = null }) {
	return (
		<View className="flex-row items-start gap-sm border-b border-outline-variant px-md pt-sm pb-sm wide:pt-lg">
			{onBack ? <IconButton as={ChevronLeft} label="Back" onPress={onBack} className="-ml-xs" /> : null}
			<View className="flex-1 gap-2xs">
				<Text variant="title">{title}</Text>
				<Text variant="label" className="text-on-surface-variant">
					{lede}
				</Text>
			</View>
			{children}
		</View>
	)
}
