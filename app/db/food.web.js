import { api } from "../lib/api"
import { noteChange } from "../lib/changes"

// Web twin of db/food.js: the server reads the lines, holds the USDA table and
// asks about barcodes, so the browser talks to nobody else. The `db` parameter
// is accepted and ignored. Every mutating call ends with noteChange().

export async function foodOn(_db, from, to) {
	const { foods } = await api(`/api/v1/food?from=${from}&day=${to}`)
	return foods
}

export async function searchFoods(name) {
	const { foods } = await api(`/api/v1/food-search?q=${encodeURIComponent(name)}`)
	return foods
}

export async function foodByBarcode(code) {
	const { food } = await api(`/api/v1/barcodes/${code}`)
	return food
}

export async function taughtFoods(_db) {
	const { foods } = await api("/api/v1/taught-foods")
	return foods
}

export async function teachFood(_db, food) {
	const data = await api("/api/v1/taught-foods", { method: "POST", body: food })
	noteChange()
	return data.food.id
}

export async function forgetFood(_db, id) {
	await api(`/api/v1/taught-foods/${id}`, { method: "DELETE" })
	noteChange()
}

export async function restoreFood(_db, id) {
	await api(`/api/v1/taught-foods/${id}/restore`, { method: "POST" })
	noteChange()
}
