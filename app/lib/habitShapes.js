import { daySize, isKept } from "@dotbook/core/habits"

// The outlines the Runs and Tide views draw, as SVG paths. Everything here is
// measured from the box it is given; the box itself is sized by a token.

const THIN = 0.25 // half a bar's height, as a share of its lane: the smallest day …
const SWELL = 0.2 // … and what the biggest adds

/** Half a bar's height on one day, in a lane `height` tall. */
export function barHalf(row, tick, height) {
	return isKept(tick) ? height * (THIN + SWELL * daySize(row.habit, row.ticks, tick)) : 0
}

export function inBar(tick) {
	return isKept(tick) && tick.by !== "llm"
}

/**
 * The bars of one habit: kept days in a row share one, as thick as each day was
 * big. `halves` and `live` run oldest first and start one day before the first
 * column, so a run that began earlier enters from the left edge.
 */
export function barsPath({ halves, live, column, height, inset }) {
	const middle = height / 2
	const reach = column / 2 - inset
	const centre = (i) => (i - 0.5) * column
	let path = ""
	for (let i = 0; i < live.length; i++) {
		if (!live[i]) continue
		let j = i
		while (live[j + 1]) j++
		if (j > 0) {
			const points = halves.slice(i, j + 1).map((half, k) => [centre(i + k), Math.max(1, half)])
			const [firstX, first] = points[0]
			const [lastX, last] = points.at(-1)
			if (i > 0) points.unshift([firstX - Math.max(0, reach - first), first])
			points.push([lastX + Math.max(0, reach - last), last])
			path += bar(points, middle)
		}
		i = j
	}
	return path
}

function bar(points, middle) {
	let top = ""
	let bottom = ""
	for (let k = 1; k < points.length; k++) {
		const [x0, a] = points[k - 1]
		const [x1, b] = points[k]
		const m = (x0 + x1) / 2
		top += `C${m} ${middle - a} ${m} ${middle - b} ${x1} ${middle - b}`
		bottom = `C${m} ${middle + b} ${m} ${middle + a} ${x0} ${middle + a}${bottom}`
	}
	const [startX, start] = points[0]
	const [endX, end] = points.at(-1)
	return `M${startX} ${middle - start}${top}A${end} ${end} 0 0 1 ${endX} ${middle + end}${bottom}A${start} ${start} 0 0 1 ${startX} ${middle - start}Z`
}

const EMPTY = 0.72 // where level 0 stands, as a share of the height …
const FULL = 0.38 // … and level 1

export function waterY(level, height) {
	return height * (EMPTY - (EMPTY - FULL) * level)
}

/** One smooth line through `levels` (oldest first), a point per `pitch`, from the left edge to today. */
export function waterLine(levels, pitch, height) {
	const points = levels.map((level, i) => [(i + 0.5) * pitch, waterY(level, height)])
	let path = `M0 ${points[0][1]}L${points[0][0]} ${points[0][1]}`
	for (let i = 1; i < points.length; i++) {
		const [x0, y0] = points[i - 1]
		const [x1, y1] = points[i]
		const m = (x0 + x1) / 2
		path += `C${m} ${y0} ${m} ${y1} ${x1} ${y1}`
	}
	return path
}
