import { cva } from "class-variance-authority"
import { useContext } from "react"
import { Text as NativeText } from "react-native"
import { cn } from "./cn"
import { TextClassContext } from "./textClass"

// Every variant sets a colour, so a Text nested in another does not inherit its
// parent's: give it the same colour class.
const textVariants = cva("font-body text-on-surface", {
	variants: {
		variant: {
			caption: "text-caption leading-caption",
			label: "text-label leading-label",
			body: "text-body leading-body",
			line: "text-callout leading-callout",
			subheading: "font-body-semibold text-subheading leading-subheading",
			title: "font-display-medium text-title2 leading-title2 tracking-title",
			eyebrow: "font-mono-medium text-caption leading-caption uppercase tracking-caps text-on-surface-variant",
			mono: "font-mono-medium text-caption leading-caption tabular-nums",
			data: "font-mono-regular text-label leading-label tabular-nums text-on-surface-variant",
		},
	},
	defaultVariants: { variant: "body" },
})

export function Text({ className, variant, ...props }) {
	const contextClass = useContext(TextClassContext)
	return <NativeText className={cn(textVariants({ variant }), contextClass, className)} {...props} />
}
