// The food table a device carries, by name: a new build gets a new name, so a
// phone copies it afresh.
export const FOODS_FILE = "foods-1.db"

// Bump when the reading rules change (extract, sense, synonyms, portions): every
// line whose reading carries another version is read again, all the way back.
export const READING_VERSION = "1"
