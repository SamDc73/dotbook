import { useQueryClient } from "@tanstack/react-query"
import { useCallback } from "react"
import { useDb } from "@/db/context"
import { syncNow } from "./client"

/** Syncs, then refreshes the sync status wherever it is on screen. */
export function useSyncNow() {
	const db = useDb()
	const queryClient = useQueryClient()
	return useCallback(async () => {
		await syncNow(db)
		queryClient.invalidateQueries({ queryKey: ["sync"] })
	}, [db, queryClient])
}
