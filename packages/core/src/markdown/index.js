// Export and import as one Markdown file. Phone, web and server share this so
// a file written anywhere reads the same everywhere.
//
// @typedef {{
//   days: { day: string, lines: { text: string, kind: "log"|"plan" }[] }[],
//   todos: { text: string, status: "open"|"done"|"trashed", dueOn: string|null, dueString: string|null, closedOn: string|null }[],
//   habits: { name: string, unit: string|null, words: string|null, ticks: { day: string, value: "kept"|"broken", amount: number|null }[] }[],
//   templates: { name: string, versions: { label: string, effectiveFrom: string, contents: string[] }[] }[],
//   recurrences: { text: string, rrule: string, dtstart: number, tzid: string, durationMin: number|null, kind: "plan"|"log" }[],
// }} Export
export { parseMarkdown } from "./parse.js"
export { renderMarkdown, wallTime } from "./render.js"
