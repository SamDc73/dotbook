// Screen time, which arrives through sync and the browser-time endpoint. Read only.

/**
 * Seconds per key over the range, most first, summed across devices — apps
 * (android:usagestats, by package) and sites (ext:firefox, by host) apart.
 * The double-count rule: sites are a breakdown of the browser app's own time,
 * so the two lists must never be added together.
 */
export async function screenTime(db, from, to) {
	const rows = await db.all(
		`SELECT source, key, sum(seconds) AS seconds FROM time_rollups
		WHERE day BETWEEN ? AND ? GROUP BY source, key ORDER BY seconds DESC`,
		[from, to]
	)
	const pick = (source) => rows.filter((row) => row.source === source).map(({ key, seconds }) => ({ key, seconds }))
	return { apps: pick("android:usagestats"), sites: pick("ext:firefox") }
}
