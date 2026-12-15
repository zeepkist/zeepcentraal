export const launchYear = 2026
export const launchTime = Date.UTC(launchYear + 1, 0, 1, 0, 1)

export function countdown(now: number) {
	const seconds = Math.max(0, Math.ceil((launchTime - now) / 1000))
	const parts = [Math.floor(seconds / 60) % 60, seconds % 60]
	if (seconds >= 3600) parts.unshift(Math.floor(seconds / 3600) % 24)
	if (seconds >= 86400) parts.unshift(Math.floor(seconds / 86400))
	return parts.map((part) => String(part).padStart(2, '0'))
}
