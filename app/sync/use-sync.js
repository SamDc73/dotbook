import { addDatabaseChangeListener } from "expo-sqlite"
import { useEffect } from "react"
import { AppState } from "react-native"
import { isSyncing } from "./client"
import { useSyncNow } from "./use-sync-now"

// When to sync: on start, on every return to the foreground, and 3 s after the
// last local change settles. Rows a sync round writes itself are ignored (the
// message tables by name, everything else while a round is in flight), so a
// round never schedules the next one. Always fire-and-forget: the UI never waits.

const SETTLE_MS = 3000
// Derived on each device and never sent, so writing them is nothing to sync.
const DERIVED_TABLES = new Set(["entry_foods", "food_readings"])
const MESSAGE_TABLES = new Set(["messages_crdt", "messages_clock"])

export function useSync() {
	const syncNow = useSyncNow()

	useEffect(() => {
		syncNow()
		const foreground = AppState.addEventListener("change", (state) => {
			if (state === "active") syncNow()
		})

		let settle = null
		const changes = addDatabaseChangeListener(({ tableName }) => {
			if (isSyncing() || MESSAGE_TABLES.has(tableName) || DERIVED_TABLES.has(tableName)) return
			clearTimeout(settle)
			settle = setTimeout(syncNow, SETTLE_MS)
		})

		return () => {
			foreground.remove()
			changes.remove()
			clearTimeout(settle)
		}
	}, [syncNow])
}
