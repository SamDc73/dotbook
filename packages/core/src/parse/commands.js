// `/` commands, and the one word the log reads as a command.
//
// A command lives at column 0 and nowhere else: `/timer 25`, `/todo book
// dentist tmr`. Mid-line a slash is a slash. `TODO` also works as a word —
// `TODO call mum fri`, `todo: buy milk` — the way it is written in Logseq and
// any markdown journal, so a todo needs no slash.

// `/name` then the rest of the line. The name is letters only.
const SLASH = /^\/([a-z]+)\b\s*(.*)$/i

// `TODO ` or `todo:` at the start of a line, any case. `todos are piling up`
// is a log line: the word must end there.
const TODO_WORD = /^todo(?::|\s)\s*(.*)$/i

/**
 * @param {string} line  the whole line as typed
 * @returns {{ name: string, rest: string } | null}
 *   `name` is lower-case; `rest` is the line after the command, trimmed.
 */
export function parseCommand(line) {
	const slash = SLASH.exec(line.trim())
	if (slash) {
		return { name: slash[1].toLowerCase(), rest: slash[2].trim() }
	}
	const todo = TODO_WORD.exec(line.trim())
	if (todo) {
		return { name: "todo", rest: todo[1].trim() }
	}
	return null
}
