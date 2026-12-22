// The hour's tint tokens are safelisted in global.css.

/** The zero-padded local hour an instant falls in, or null. */
export function hourOf(ts) {
	return ts === null ? null : String(new Date(ts).getHours()).padStart(2, "0")
}

/** @param {number|null} ts  the row's moment; null draws the plain hairline */
export function gutter(ts) {
	return ts === null ? "border-l-2 border-outline-variant pl-md" : `border-l-2 border-hour-${hourOf(ts)} pl-md`
}
