// @dotbook/core/food — calories and water, read out of the log's own lines.
// The text stays the truth: everything here is recomputable from it, the
// bundled USDA table (data/foods.db) and what the person taught.

export { isBarcode, lookupBarcode } from "./barcode.js"
export { readCorrection } from "./correction.js"
export { asEaten } from "./extract.js"
export { foodsBetween, refreshFoods, taughtFoods } from "./log.js"
export { foodChoices } from "./search.js"
export { taughtRow } from "./taught.js"
export { foodDays, foodTotals, usualKcal } from "./totals.js"
export { FOODS_FILE } from "./version.js"
export { foodKey } from "./words.js"
