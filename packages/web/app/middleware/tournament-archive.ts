export default defineNuxtRouteMiddleware((to) => {
	const keys = ['historyAfter', 'historyBefore', 'historyLast']
	if (keys.some((key) => key in to.query)) {
		return navigateTo({ path: `${to.path.replace(/\/$/, '')}/archive`, query: to.query })
	}
})
