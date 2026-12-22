// @dotbook/core/habits — the rules every surface must agree on.
// Habit definitions and ticks live in the database (migration 9); the LLM
// classifier that proposes ticks lives on the server. This package only
// decides what a set of ticks means.
//
// A habit is shaped to move to and from uHabits (Loop Habit Tracker), yes/no
// habits only — nothing here has a field uHabits lacks:
//   habits.name                ↔ Habits.name (question, colour, frequency:
//                                uHabits' defaults — daily, no reminder)
//   habits in created_at order ↔ Habits.position
//   a manual tick, `kept`      ↔ Repetitions.value YES_MANUAL (2)
//   a manual tick, `broken`    ↔ Repetitions.value NO (0)
//   no tick                    ↔ UNKNOWN (-1), which uHabits does not store either
//   habit_ticks.day            ↔ Repetitions.timestamp, UTC midnight of that day
// A proposal (`by: llm`) has no uHabits twin and stays here.

export { effectiveTick } from "./ticks.js"
