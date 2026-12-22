// The amounts food is written in, and what each weighs when the food itself
// does not say (portion.js asks the food's own portions first).

const UNITS = {
	// weight
	g: { spellings: ["g", "gr", "gram", "grams", "gm"], grams: 1 },
	kg: { spellings: ["kg", "kilo", "kilos"], grams: 1000 },
	oz: { spellings: ["oz", "ounce", "ounces"], grams: 28.35 },
	lb: { spellings: ["lb", "lbs", "pound", "pounds"], grams: 453.6 },
	// volume, at the weight of water
	ml: { spellings: ["ml"], grams: 1, volume: true },
	cl: { spellings: ["cl"], grams: 10, volume: true },
	l: { spellings: ["l", "liter", "liters", "litre", "litres"], grams: 1000, volume: true },
	cup: { spellings: ["cup", "cups"], grams: 240, volume: true, portion: "cup" },
	tbsp: { spellings: ["tbsp", "tablespoon", "tablespoons"], grams: 15, volume: true, portion: "tbsp|tablespoon" },
	tsp: { spellings: ["tsp", "teaspoon", "teaspoons"], grams: 5, volume: true, portion: "tsp|teaspoon" },
	glass: { spellings: ["glass", "glasses"], grams: 250, volume: true },
	mug: { spellings: ["mug", "mugs"], grams: 300, volume: true },
	bottle: { spellings: ["bottle", "bottles"], grams: 500, volume: true, portion: "bottle" },
	can: { spellings: ["can", "cans", "tin", "tins"], grams: 330, portion: "can" },
	pint: { spellings: ["pint", "pints"], grams: 500, volume: true },
	shot: { spellings: ["shot", "shots"], grams: 30, volume: true, portion: "shot|fl oz" },
	// by the piece: only the food knows; a bowl or a plate is so many cups of it
	slice: { spellings: ["slice", "slices"], grams: 30, portion: "medium or regular slice|regular slice|slice|piece" },
	piece: { spellings: ["piece", "pieces", "pc", "pcs"], grams: null, portion: "piece|item" },
	bowl: { spellings: ["bowl", "bowls"], grams: 360, portion: "bowl", cups: 1.5 },
	plate: { spellings: ["plate", "plates"], grams: 350, portion: "plate", cups: 1.5 },
	handful: { spellings: ["handful", "handfuls"], grams: 30, portion: "handful" },
	scoop: { spellings: ["scoop", "scoops"], grams: 30, portion: "scoop" },
	pack: {
		spellings: ["pack", "packs", "packet", "packets", "bag", "bags"],
		grams: null,
		portion: "package|packet|bag",
	},
	small: { spellings: ["small"], grams: null, portion: "small" },
	medium: { spellings: ["medium"], grams: null, portion: "medium" },
	large: { spellings: ["large"], grams: null, portion: "large" },
	serving: { spellings: ["serving", "servings", "portion", "portions"], grams: null },
	// a dose, a distance, a while: never a food
	dose: {
		spellings:
			"mg mcg ug µg iu pill pills tab tabs tablet tablets cap caps capsule capsules drop drops min mins minutes h hr hrs hours km mi miles reps sets steps pages".split(
				" "
			),
		grams: null,
	},
}

export const UNIT_BY_SPELLING = new Map(
	Object.entries(UNITS).flatMap(([unit, { spellings }]) => spellings.map((spelling) => [spelling, unit]))
)

/** Numbers people write as words. */
export const SPELLED = {
	half: 1 / 2,
	one: 1,
	two: 2,
	couple: 2,
	three: 3,
	few: 3,
	four: 4,
	five: 5,
	six: 6,
	eight: 8,
	ten: 10,
	dozen: 12,
}

export const DOSE = "dose"

/** `{ grams, volume?, portion? }` for a canonical unit. */
export function unitInfo(unit) {
	return UNITS[unit]
}
