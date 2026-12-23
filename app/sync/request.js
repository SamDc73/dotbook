const REACH_MS = 15000
const TRANSFER_MS = 5 * 60 * 1000

/** `192.168.1.20` is enough: a bare IP or machine name is plain HTTP, a domain is HTTPS. */
export function serverAddress(typed) {
	const address = typed.trim().replace(/\/+$/, "")
	if (address === "" || /^https?:\/\//i.test(address)) return address
	const host = address.split(/[:/]/)[0]
	const local = /^\d+(\.\d+){3}$/.test(host) || !host.includes(".")
	return `${local ? "http" : "https"}://${address}`
}

// Android waits forever for a server it cannot reach (a VPN that is off), and
// every later sync would wait behind it. A first sync carries the whole log and
// may be slow, so only being there has the short limit.
export async function request(url, options) {
	await fetchWithin(REACH_MS, new URL("/api/v1/health", url).href)
	return fetchWithin(TRANSFER_MS, url, options)
}

async function fetchWithin(limit, url, options) {
	const controller = new AbortController()
	// Left running once the answer starts: its body can stall too.
	setTimeout(() => controller.abort(), limit)
	try {
		return await fetch(url, { ...options, signal: controller.signal })
	} catch {
		throw new Error(`no answer from ${url.split("/")[2]}`)
	}
}
