// @dotbook/core/habits — the rules every surface must agree on.
// Habit definitions and ticks live in the database (migration 9); the LLM
// classifier that proposes ticks lives on the server. This package only
// decides what a set of ticks means.
//
// A habit is shaped to move to and from uHabits (Loop Habit Tracker), whose
// habits are yes/no or a number with a unit:
//   habits.name                ↔ Habits.name (question, colour, frequency:
//                                uHabits' defaults — daily, no reminder)
//   habits.unit                ↔ Habits.unit, on a habit of type number
//   habits in created_at order ↔ Habits.position
//   a manual tick, `kept`      ↔ Repetitions.value YES_MANUAL (2)
//   a manual tick, `broken`    ↔ Repetitions.value NO (0)
//   habit_ticks.amount         ↔ Repetitions.value, which counts in thousandths
//   no tick                    ↔ UNKNOWN (-1), which uHabits does not store either
//   habit_ticks.day            ↔ Repetitions.timestamp, UTC midnight of that day
// A proposal (`by: llm`) and a habit answered in words have no uHabits twin.

export {
	amountOf,
	amountText,
	cleanWords,
	daySize,
	dayTone,
	fitsHabit,
	habitKind,
	habitWords,
	isKept,
	tapAnswer,
	usualAmount,
	waterLevels,
} from "./answers.js"
export { effectiveTick } from "./ticks.js"
