// Names people use that USDA's alias list lacks: British and colloquial
// English, coffee-shop words, spellings. Applied to a name before any search.
// Measured in research/foodbench: the list is worth a third of all synonyms.
//
// PHRASES match the whole name only ("pop" is a soft drink, "pop tart" is
// not). WORDS are safe to swap wherever they occur.
const PHRASES = {
	// The bare word means the everyday one, not the first USDA lists.
	toast: "bread toasted",
	pizza: "pizza cheese",
	cereal: "cereal ready-to-eat",
	salad: "lettuce salad",
	chocolate: "chocolate candy other",
	chips: "potato chips",
	snickers: "snickers candy",
	whey: "whey protein powder",
	"whey protein": "whey protein powder",
	"broccoli sprouts": "sprouts",
	"brocli sprouts": "sprouts",
	oj: "orange juice",
	"pb&j": "peanut butter and jelly sandwich",
	pbj: "peanut butter and jelly sandwich",
	pop: "soft drink",
	soda: "soft drink",
	"fizzy drink": "soft drink",
	coke: "soft drink cola",
	cola: "soft drink cola",
	"coca cola": "soft drink cola",
	"diet coke": "soft drink cola diet",
	"coke zero": "soft drink cola diet",
	fries: "french fries",
	mince: "ground beef",
	"beef mince": "ground beef",
	"minced beef": "ground beef",
	"turkey mince": "ground turkey",
	"pork mince": "ground pork",
	"lamb mince": "ground lamb",
	"candy floss": "cotton candy",
	"mac and cheese": "macaroni and cheese",
	"mac n cheese": "macaroni and cheese",
	"spag bol": "spaghetti with meat sauce",
	bolognese: "spaghetti with meat sauce",
	"spaghetti bolognese": "spaghetti with meat sauce",
	kebab: "kabob",
	"doner kebab": "gyro",
	latte: "coffee latte",
	"flat white": "coffee latte",
	cappuccino: "coffee cappuccino",
	espresso: "coffee espresso",
	"cold brew": "coffee cold brew",
	matcha: "green tea",
	"matcha latte": "green tea latte",
	chai: "tea chai",
	boba: "bubble tea",
	cuppa: "tea hot leaf black",
	tea: "tea hot leaf black",
	"jacket potato": "baked potato",
	"ice lolly": "popsicle",
	"fish fingers": "fish sticks",
	"spring onion": "green onion",
	"spring onions": "green onions",
	"garbanzo beans": "chickpeas",
	"protein shake": "protein powder shake",
}
const WORDS = {
	aubergine: "eggplant",
	courgette: "zucchini",
	courgettes: "zucchini",
	prawn: "shrimp",
	prawns: "shrimp",
	spuds: "potato",
	spud: "potato",
	crisps: "potato chips",
	porridge: "oatmeal",
	rocket: "arugula",
	coriander: "cilantro",
	maize: "corn",
	sweetcorn: "corn",
	garbanzos: "chickpeas",
	donut: "doughnut",
	donuts: "doughnuts",
	yoghurt: "yogurt",
	soya: "soy",
	beetroot: "beets",
	capsicum: "bell pepper",
	swede: "rutabaga",
	wholemeal: "whole wheat",
	tinned: "canned",
	scallions: "green onions",
	scallion: "green onion",
	kebabs: "kabobs",
	rashers: "bacon",
	bangers: "sausages",
	mangetout: "snow peas",
	tikka: "curry",
	masala: "curry",
}

/** The name as USDA would word it. */
export function expand(name) {
	const key = name.trim().toLowerCase()
	if (Object.hasOwn(PHRASES, key)) return PHRASES[key]
	return key
		.split(/\s+/)
		.map((word) => (Object.hasOwn(WORDS, word) ? WORDS[word] : word))
		.join(" ")
}

/** Whether the whole name is one dish the list knows — `mac and cheese` is not two foods. */
export function isKnownPhrase(name) {
	return Object.hasOwn(PHRASES, name.trim().toLowerCase())
}
