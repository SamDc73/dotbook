import { useRouter } from "expo-router"
import Utensils from "lucide-react-native/icons/utensils"
import { Pressable, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useWide } from "../lib/wide"
import {
	HabitGlyph,
	MoreGlyph,
	SettingsGlyph,
	TemplatesGlyph,
	TodayGlyph,
	TodoGlyph,
	TrendsGlyph,
} from "./icons/Glyphs"
import { Icon } from "./ui/Icon"
import { PRESS_ROW } from "./ui/press"
import { Text } from "./ui/Text"
import { Wordmark } from "./Wordmark"

// One list of places, drawn as a rail on wide screens and a bar below that. The
// insets sit on a box of their own: a padding class outranks an inline padding.
const PLACES = [
	{ name: "index", href: "/", label: "Today", glyph: TodayGlyph },
	{ name: "todos", href: "/todos", label: "Todos", glyph: TodoGlyph },
	{ name: "habits", href: "/habits", label: "Habits", glyph: HabitGlyph },
	{ name: "food", href: "/food", label: "Food", glyph: Utensils },
	{ name: "templates", href: "/templates", label: "Templates", glyph: TemplatesGlyph },
	{ name: "trends", href: "/trends", label: "Trends", glyph: TrendsGlyph },
	{ name: "settings", href: "/settings", label: "Settings", glyph: SettingsGlyph },
]
const PHONE = ["index", "todos", "habits", "food"]
const MORE = { name: "more", href: "/more", label: "More", glyph: MoreGlyph }

export function SectionBar({ state }) {
	const wide = useWide()
	const current = state.routes[state.index].name
	if (wide) return <Rail current={current} />
	return <Bar current={current} />
}

function Rail({ current }) {
	const insets = useSafeAreaInsets()
	return (
		<View className="w-rail border-r border-outline-variant bg-surface" style={{ paddingTop: insets.top }}>
			<View className="gap-3xs px-sm py-md">
				<Wordmark className="mx-sm mb-md h-md self-start" />
				{PLACES.map((place) => (
					<RailItem key={place.name} place={place} active={place.name === current} />
				))}
			</View>
		</View>
	)
}

function RailItem({ place, active }) {
	const router = useRouter()
	return (
		<Pressable
			onPress={() => router.navigate(place.href)}
			accessibilityRole="tab"
			accessibilityState={{ selected: active }}
			className={
				active
					? "flex-row items-center gap-xs rounded-item bg-primary-wash px-sm py-navitem"
					: `flex-row items-center gap-xs rounded-item px-sm py-navitem ${PRESS_ROW}`
			}
		>
			<Icon as={place.glyph} className={active ? "text-primary" : "text-on-surface-variant"} />
			<Text variant="line" className={active ? "font-body-semibold text-primary" : "text-on-surface-variant"}>
				{place.label}
			</Text>
		</Pressable>
	)
}

function Bar({ current }) {
	const insets = useSafeAreaInsets()
	const items = PLACES.filter((place) => PHONE.includes(place.name))
	// Anything not in the bar is reached through More, which then reads as active.
	const moreActive = !PHONE.includes(current)
	return (
		<View className="border-t border-outline-variant bg-surface" style={{ paddingBottom: insets.bottom }}>
			<View className="flex-row px-2xs py-2xs">
				{items.map((place) => (
					<BarItem key={place.name} place={place} active={place.name === current} />
				))}
				<BarItem place={MORE} active={moreActive} />
			</View>
		</View>
	)
}

function BarItem({ place, active }) {
	const router = useRouter()
	return (
		<Pressable
			onPress={() => router.navigate(place.href)}
			accessibilityRole="tab"
			accessibilityState={{ selected: active }}
			className={`flex-1 items-center gap-3xs rounded-item py-xs ${PRESS_ROW}`}
		>
			<Icon as={place.glyph} className={active ? "text-primary" : "text-on-surface-variant"} />
			<Text variant="caption" className={active ? "font-body-semibold text-primary" : "text-on-surface-variant"}>
				{place.label}
			</Text>
		</Pressable>
	)
}
