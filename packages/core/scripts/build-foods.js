// USDA FoodData Central → data/foods.db, the food table the app and the server
// both ship. Public domain, built once by hand; nothing is fetched at runtime.
//
//   bun scripts/build-foods.js <fndds dir> <sr dir>    (each holds one unpacked zip)
//
// The zips, from https://fdc.nal.usda.gov/download-datasets.html:
//   FoodData_Central_survey_food_csv_2024-10-31.zip   foods as eaten, portions, aliases
//   FoodData_Central_sr_legacy_food_csv_2018-04.zip   single ingredients
//
// Bump FOODS_FILE in src/food/version.js with every new build: a phone copies
// the file once per name, and lines already read are read again.

import { Database } from "bun:sqlite"
import { existsSync, rmSync, statSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { Glob } from "bun"
import Papa from "papaparse"

// SR Legacy keys nutrients by id (1008 = energy); FNDDS by the older number (208).
const NUTRIENTS = {
	1008: "kcal",
	1003: "protein",
	1004: "fat",
	1005: "carbs",
	208: "kcal",
	203: "protein",
	204: "fat",
	205: "carbs",
}
// food_attribute_type 1001, "Additional Description": "Coke" for "Soft drink, cola".
const ALIAS_TYPE = "1001"
// Portions nobody types.
const UNUSED_PORTION = /^(Guideline|1 (cubic|surface|linear) )/

const [fnddsRoot, srRoot] = process.argv.slice(2)
if (!fnddsRoot || !srRoot) throw new Error("usage: bun scripts/build-foods.js <fndds dir> <sr dir>")

const OUT = new URL("../data/foods.db", import.meta.url).pathname
rmSync(OUT, { force: true })
const db = new Database(OUT, { create: true })
db.exec(`CREATE TABLE foods (id INTEGER PRIMARY KEY, source TEXT, name TEXT, aliases TEXT,
	kcal REAL, protein REAL, fat REAL, carbs REAL, portions TEXT)`)
await addSource("fndds", fnddsRoot)
await addSource("sr", srRoot)
// detail=none: a search ORs single trigrams, so positions would be dead weight.
db.exec(`CREATE VIRTUAL TABLE foods_fts USING fts5(name, aliases,
	content='foods', content_rowid='id', tokenize='trigram', detail=none)`)
db.exec("INSERT INTO foods_fts(foods_fts) VALUES ('rebuild')")
db.exec("INSERT INTO foods_fts(foods_fts) VALUES ('optimize')")
db.exec("VACUUM")
console.log(db.query("SELECT source, count(*) AS foods FROM foods GROUP BY source").all())
console.log(`foods.db: ${(statSync(OUT).size / 1e6).toFixed(1)} MB`)

async function addSource(source, root) {
	const [match] = [...new Glob("**/food.csv").scanSync({ cwd: root })]
	if (!match) throw new Error(`no food.csv under ${root}`)
	const dir = `${root.replace(/\/?$/, "/")}${match.slice(0, -"food.csv".length)}`
	const csv = async (name) =>
		Papa.parse(await readFile(`${dir}${name}`, "utf8"), { header: true, skipEmptyLines: true }).data

	const units = new Map((await csv("measure_unit.csv")).map((unit) => [unit.id, unit.name]))
	const per100 = new Map()
	for (const row of await csv("food_nutrient.csv")) {
		const key = NUTRIENTS[row.nutrient_id]
		if (key) per100.set(row.fdc_id, { ...per100.get(row.fdc_id), [key]: Number(row.amount) })
	}
	const aliases = new Map()
	if (existsSync(`${dir}food_attribute.csv`)) {
		for (const row of await csv("food_attribute.csv")) {
			if (row.food_attribute_type_id !== ALIAS_TYPE || !row.value) continue
			aliases.set(row.fdc_id, [...(aliases.get(row.fdc_id) ?? []), row.value.trim()])
		}
	}
	const portions = new Map()
	const rows = (await csv("food_portion.csv")).sort((a, b) => Number(a.seq_num || 0) - Number(b.seq_num || 0))
	for (const row of rows) {
		// FNDDS writes "1 egg"; SR Legacy writes amount + unit + modifier ("1", "large").
		const unit = units.get(row.measure_unit_id)
		const named = unit && unit !== "undetermined" ? unit : ""
		const what = row.portion_description || [row.amount, named, row.modifier].filter(Boolean).join(" ")
		const grams = Number(row.gram_weight)
		if (!(grams > 0) || UNUSED_PORTION.test(what)) continue
		portions.set(row.fdc_id, [...(portions.get(row.fdc_id) ?? []), [what, grams]])
	}
	const insert = db.prepare("INSERT INTO foods VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
	const foods = await csv("food.csv")
	db.transaction(() => {
		for (const { fdc_id: id, description } of foods) {
			const n = per100.get(id)
			if (n?.kcal === undefined) continue
			const alias = aliases.get(id)?.join(" ; ") ?? null
			const sizes = JSON.stringify(portions.get(id) ?? [])
			insert.run(
				Number(id),
				source,
				description,
				alias,
				n.kcal,
				n.protein ?? null,
				n.fat ?? null,
				n.carbs ?? null,
				sizes
			)
		}
	})()
}
