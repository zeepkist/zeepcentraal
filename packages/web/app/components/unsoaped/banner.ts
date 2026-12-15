import { launchTime, launchYear } from './countdown'

const start = Date.UTC(launchYear, 11, 18)
const end = Date.UTC(launchYear + 1, 0, 18)

export function bannerState(now: number) {
	if (now < start) return { next: start, label: null }
	if (now < launchTime) return { next: launchTime, label: 'See the countdown' }
	if (now < end) return { next: end, label: 'Explore the recap' }
	return { next: null, label: null }
}
