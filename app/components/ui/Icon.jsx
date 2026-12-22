import { styled } from "nativewind"
import { Platform, View } from "react-native"
import { cn } from "./cn"

// Lucide icons take their colour and size as props. styled() lets token classes
// drive them instead, so an icon never carries a colour in JavaScript:
//   <Icon as={ChevronLeft} className="text-primary" />
// Every icon is one size (h-icon w-icon, √φ) unless a class says otherwise.
// (react-native-reusables does this with NativeWind 4's cssInterop, which v5 replaced.)
const StyledIcon = styled(Platform.OS === "web" ? BoxedGlyph : Glyph, {
	className: { target: "style", nativeStyleMapping: { color: "color", width: "size", height: "size" } },
})

// One line weight for every icon, ours and lucide's.
const STROKE = 1.6

export function Icon({ className, ...props }) {
	return <StyledIcon strokeWidth={STROKE} className={cn("h-icon w-icon", className)} {...props} />
}

function Glyph({ as: Drawing, ...props }) {
	return <Drawing {...props} />
}

// On the web the class stays a class, and lucide hands it to every shape inside
// the icon: a browser then draws each <rect> as wide as the whole icon. So a box
// takes the class — its colour is inherited, `currentColor` — and the glyph fills it.
function BoxedGlyph({ as: Drawing, style, ...props }) {
	return (
		<View style={style}>
			<Drawing size="100%" {...props} />
		</View>
	)
}
