// Reads the file render.js writes, and anything hand-written in the same
// shape. Lenient: a line that fits no pattern is skipped, never an error.
import { TZDate } from "@date-fns/tz"
import { amountOf, cleanWords } from "../habits/index.js"

const DAY = /^\d{4}-\d{2}-\d{2}$/
const TODO = /^- \[( |x|-)\] (.*)$/
const DATED = /^(.*) · (\d{4}-\d{2}-\d{2})$/
// A repeating todo ends with its phrase: `- [ ] water plants · 2026-11-02 · every 3 days`.
const REPEATS = /^(.*) · (every .*|daily|weekly|monthly|yearly|annually)$/
// `- name`, never a tick line that lost its indent. A file from before habits
// were only a name ends `· do` or `· avoid`; that word is dropped. One that is
// not yes or no says how it is answered: `· number: min`, `· words: Bad, OK, Good`.
const HABIT = /^- (?!\d{4}-\d{2}-\d{2} · )(.*?)(?: · (?:do|avoid))?(?: · (number|words)(?:: (.*))?)?$/
const TICK = /^ {2}- (\d{4}-\d{2}-\d{2}) · (kept|broken)(?: · (.+))?$/
const WALL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/
const STATUS = { " ": "open", x: "done", "-": "trashed" }

/**
 * @param {string} text
 * @returns {import("./index.js").Export}
 */
export function parseMarkdown(text) {
	const data = { days: [], todos: [], habits: [], templates: [], recurrences: [] }
	let section = null
	let day = null
	let habit = null
	let version = null

	for (const raw of text.split(/\r?\n/)) {
		const line = raw.replace(/\s+$/, "")
		if (line.startsWith("## ")) {
			const title = line.slice(3).trim()
			day = null
			habit = null
			version = null
			if (DAY.test(title)) {
				section = "day"
				day = { day: title, lines: [] }
				data.days.push(day)
			} else {
				section = title.toLowerCase()
			}
			continue
		}
		if (section === "day") {
			if (line.startsWith("- [ ] ")) day.lines.push({ text: line.slice(6), kind: "plan" })
			else if (line.startsWith("- ")) day.lines.push({ text: line.slice(2), kind: "log" })
		} else if (section === "todos") {
			const todo = parseTodo(line)
			if (todo) data.todos.push(todo)
		} else if (section === "habits") {
			const head = line.match(HABIT)
			const tick = line.match(TICK)
			if (head) {
				habit = parseHabit(head)
				data.habits.push(habit)
			} else if (tick && habit) {
				habit.ticks.push({ day: tick[1], value: tick[2], amount: amountOf(habit, tick[3]) })
			}
		} else if (section === "templates") {
			if (line.startsWith("### ")) {
				version = startVersion(data.templates, line.slice(4))
			} else if (line.startsWith("- ") && version) {
				version.contents.push(line.slice(2))
			}
		} else if (section === "recurring") {
			const rule = parseRule(line)
			if (rule) data.recurrences.push(rule)
		}
	}
	return data
}

function parseTodo(line) {
	const m = line.match(TODO)
	if (!m) return null
	const status = STATUS[m[1]]
	const repeats = m[2].match(REPEATS)
	const rest = repeats ? repeats[1] : m[2]
	const dated = rest.match(DATED)
	const text = dated ? dated[1] : rest
	const when = dated ? dated[2] : null
	return {
		text,
		status,
		dueOn: status === "open" ? when : null,
		dueString: repeats ? repeats[2] : null,
		closedOn: status === "open" ? null : when,
	}
}

// `name · label · YYYY-MM-DD`; the name may itself contain ` · `.
function startVersion(templates, heading) {
	const parts = heading.split(" · ")
	if (parts.length < 3 || !DAY.test(parts[parts.length - 1])) return null
	const effectiveFrom = parts.pop()
	const label = parts.pop()
	const name = parts.join(" · ")
	let template = templates.find((t) => t.name === name)
	if (!template) {
		template = { name, versions: [] }
		templates.push(template)
	}
	const version = { label, effectiveFrom, contents: [] }
	template.versions.push(version)
	return version
}

// `text · RRULE:… · 2026-09-01T14:00 · Zone/Name [· N min] · plan|log`
function parseRule(line) {
	if (!line.startsWith("- ")) return null
	const parts = line.slice(2).split(" · ")
	const at = parts.findIndex((p) => p.startsWith("RRULE:"))
	if (at < 1 || parts.length < at + 4) return null
	const [rrule, wall, tzid, ...rest] = parts.slice(at)
	const kind = rest.pop()
	const minutes = rest[0]?.match(/^(\d+) min$/)
	const clock = wall.match(WALL)
	if (!clock || (kind !== "plan" && kind !== "log")) return null
	const [, y, mo, d, h, mi] = clock.map(Number)
	return {
		text: parts.slice(0, at).join(" · "),
		rrule,
		dtstart: new TZDate(y, mo - 1, d, h, mi, tzid).getTime(),
		tzid,
		durationMin: minutes ? Number(minutes[1]) : null,
		kind,
	}
}

function parseHabit([, name, kind, answers = ""]) {
	const words = kind === "words" ? cleanWords(answers.split(",")) : null
	return { name, unit: kind === "number" ? answers : null, words: words && JSON.stringify(words), ticks: [] }
}
