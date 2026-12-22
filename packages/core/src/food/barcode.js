// A packet's barcode → what is in it, from Open Food Facts (openfoodfacts.org,
// a free, community-run database). The only request in the app that leaves the
// person's own devices and server: made when they scan or type a code, never
// otherwise, and it carries the digits and nothing else.

const FIELDS = "product_name,brands,nutriments,serving_quantity,product_quantity"
const KJ_PER_KCAL = 4.184

export function isBarcode(code) {
	return /^\d{8,14}$/.test(code)
}

/**
 * @param {string} code  EAN-8/13 or UPC digits
 * @returns {Promise<object | null>} `{ barcode, label, kcal, protein, fat, carbs, servingG }`
 *   per 100 g, or null when the database has no such product or no calories for it
 */
export async function lookupBarcode(code, request = fetch) {
	if (!isBarcode(code)) throw new Error("A barcode is 8 to 14 digits.")
	const response = await request(`https://world.openfoodfacts.org/api/v2/product/${code}?fields=${FIELDS}`)
	if (response.status === 404) return null
	if (!response.ok) throw new Error(`Open Food Facts answered ${response.status}`)
	const { product } = await response.json()
	return product ? fromProduct(code, product) : null
}

function fromProduct(barcode, product) {
	const per100 = product.nutriments ?? {}
	const kcal = amount(per100["energy-kcal_100g"]) ?? fromKj(amount(per100.energy_100g))
	if (kcal === null) return null
	const brand = product.brands?.split(",")[0].trim()
	return {
		barcode,
		label: [brand, product.product_name].filter(Boolean).join(" ") || barcode,
		kcal,
		protein: amount(per100.proteins_100g),
		fat: amount(per100.fat_100g),
		carbs: amount(per100.carbohydrates_100g),
		servingG: amount(product.serving_quantity) || amount(product.product_quantity) || null,
	}
}

function amount(value) {
	const number = Number.parseFloat(value)
	return Number.isFinite(number) ? number : null
}

function fromKj(kj) {
	return kj === null ? null : kj / KJ_PER_KCAL
}
