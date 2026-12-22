// A line → the foods in it, each with its weight and what 100 g of it holds.
// Strict where nothing says a line is about eating ("coffee with mum" is a
// coffee, "deep work" is not food), lenient where the words do ("had brocli").

import { foodPieces, isMeal } from "./extract.js"
import { gramsOf } from "./portion.js"
import { searchFoods } from "./search.js"
import { isKnownPhrase } from "./synonyms.js"
import { DOSE } from "./units.js"

// Foods that are something else more often: a date, a traffic jam, a study
// session called a sub. Read as food only when the line speaks of eating or of an amount.
const AMBIGUOUS = new Set(
	"date dates jam beat beats roll rolls mint punch shake stew squash chip chips nuts pop wing wings sub wrap club bar bars crisp rocket mince fish game heart leaf leaves duck goose tongue pepper sage thyme ginger herbs oil salt sugar ice cream spread dip sauce mix cake pie sandwich dressing baby turkey bear seal whale chess light raw dry plain whole hot cold fresh frozen sweet".split(
		" "
	)
)
// Supplements USDA also lists as foods, by the hundred grams.
const SUPPLEMENT =
	/\b(?:fish oil|cod liver oil|krill oil|creatine|collagen|(?:multi)?vitamins?|electrolytes?|caffeine|theanine|melatonin|magnesium|zinc|iron|nicotine)\b/i
// Every word found as spelled, or as a listed alias; a typo scores less.
const CERTAIN = 0.89
const PLAUSIBLE = 0.7
// How far down the ranking to look for a food the word names outright.
const DEEP = 10
// Milk and sugar in a drink are a splash, not a glass.
const DRINK = /\b(?:coffee|tea|espresso|americano|matcha)\b/i
const ADDED = /^(?:milk|cream|oat milk|almond milk|soy milk|creamer|honey|sugar)$/i
const SPLASH_GRAMS = { milk: 30, sugar: 5, honey: 7 }

/**
 * @param {{ all: Function }} foods  the open foods.db
 * @param {string} text  a line's body, or one template item
 * @param {{ eating?: boolean, search?: typeof searchFoods }} [options]
 * @returns {Promise<object[]>} the pieces of foodPieces, each with `food` (id,
 *   name, kcal/protein/fat/carbs per 100 g) and `grams` — or `food: null` for a
 *   name USDA does not know, kept because the person may have taught it.
 */
export async function readFoods(foods, text, { eating = false, search = searchFoods } = {}) {
	const pieces = []
	for (const piece of joinDishes(foodPieces(text, { eating }), text)) {
		if (piece.unit === DOSE || SUPPLEMENT.test(piece.name)) continue
		const food = await identify(foods, piece, search)
		pieces.push({ ...piece, food, grams: food ? weigh(piece, food, pieces.at(-1)) : null })
	}
	return pieces
}

async function identify(foods, piece, search) {
	if (isMeal(piece.name)) return null
	// A bare number settles `4 dates`, but not a misspelling: `phone 16` is no corn pone.
	const evidence = piece.eating || piece.unit !== null || piece.typedKcal !== null
	if (!evidence && piece.qty === null && AMBIGUOUS.has(piece.name)) return null
	const found = await search(foods, piece.name, { limit: evidence ? 1 : DEEP, exact: !evidence })
	const sure = found.find(({ coverage, names }) => (evidence ? coverage >= PLAUSIBLE : names && coverage >= CERTAIN))
	return sure?.food ?? null
}

function weigh(piece, food, before) {
	if (piece.qty === null && piece.joined === "with" && before && DRINK.test(before.name) && ADDED.test(piece.name)) {
		return SPLASH_GRAMS[piece.name] ?? SPLASH_GRAMS.milk
	}
	return gramsOf(piece.qty, piece.unit, food)
}

/** `mac and cheese`, `fish and chips`: two pieces the synonym list knows as one dish. */
function joinDishes(pieces, text) {
	const dishes = []
	for (const piece of pieces) {
		const last = dishes.at(-1)
		const whole = last ? text.slice(last.at, piece.at + piece.length).toLowerCase() : ""
		if (last && ["and", "&"].includes(piece.joined) && isKnownPhrase(whole)) {
			Object.assign(last, { name: whole, length: whole.length, typedKcal: last.typedKcal ?? piece.typedKcal })
		} else {
			dishes.push({ ...piece })
		}
	}
	return dishes
}
