// Sums over the foods of a day. A day nothing was eaten on in the log has no
// total: absent is unknown, not zero.

const SUMMED = ["kcal", "protein", "fat", "carbs", "waterMl"]
// Fewer logged days than this say nothing about what is usual.
const MIN_USUAL_DAYS = 3

/**
 * `{ kcal, protein, fat, carbs, waterMl }` over `items` (foodsBetween), each food
 * counted as the whole number it is shown as, so a list adds up to its total.
 */
export function foodTotals(items) {
	return Object.fromEntries(
		SUMMED.map((key) => [key, items.reduce((sum, item) => sum + Math.round(item[key] ?? 0), 0)])
	)
}

/** @returns {Map<string, ReturnType<typeof foodTotals>>} each day that has any food or water */
export function foodDays(items) {
	const days = [...new Set(items.map((item) => item.day))]
	return new Map(days.map((day) => [day, foodTotals(items.filter((item) => item.day === day))]))
}

/** The median calories of the days that have some, `day` itself left out; null when too few. */
export function usualKcal(days, day) {
	const eaten = [...days].filter(([other, total]) => other !== day && total.kcal > 0).map(([, total]) => total.kcal)
	if (eaten.length < MIN_USUAL_DAYS) return null
	const sorted = eaten.sort((a, b) => a - b)
	const middle = Math.floor(sorted.length / 2)
	return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}
