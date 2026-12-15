import { launchTime } from '../components/unsoaped/countdown'

export default defineNuxtRouteMiddleware(() => {
	if (Date.now() < launchTime) return navigateTo('/unsoaped', { replace: true })
})
