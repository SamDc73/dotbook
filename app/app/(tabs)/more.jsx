import { useRouter } from "expo-router"
import { Pressable, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { SettingsGlyph, TemplatesGlyph, TrendsGlyph } from "../../components/icons/Glyphs"
import { ScreenHeader } from "../../components/ScreenHeader"
import { Icon } from "../../components/ui/Icon"
import { PRESS_ROW } from "../../components/ui/press"
import { Text } from "../../components/ui/Text"

// The phone's last tab: the places that did not fit in the bar. On wide
// screens the rail lists all of them and this screen is never shown.
const PLACES = [
	{ href: "/templates", label: "Templates", hint: "One word that logs many lines", glyph: TemplatesGlyph },
	{ href: "/trends", label: "Trends", hint: "Moved together, not caused", glyph: TrendsGlyph },
	{ href: "/settings", label: "Settings", hint: "Server, screen time, your data", glyph: SettingsGlyph },
]

export default function More() {
	const router = useRouter()
	const insets = useSafeAreaInsets()
	return (
		<View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
			<ScreenHeader title="More" lede="Templates, trends and settings" />
			<View className="px-md pt-xs">
				{PLACES.map((place) => (
					<Pressable
						key={place.href}
						onPress={() => router.navigate(place.href)}
						className={`flex-row items-center gap-md border-b border-dashed border-outline-variant py-sm ${PRESS_ROW}`}
					>
						<Icon as={place.glyph} className="text-on-surface-variant" />
						<View className="flex-1 gap-2xs">
							<Text variant="line">{place.label}</Text>
							<Text variant="caption" className="text-on-surface-variant">
								{place.hint}
							</Text>
						</View>
					</Pressable>
				))}
			</View>
		</View>
	)
}
