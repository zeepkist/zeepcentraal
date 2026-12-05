const scriptUrl = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
let pending: Promise<TurnstileApi> | undefined

export function isLocalTurnstileHost() {
	return window.location.hostname === 'localhost'
}

export function loadTurnstile(): Promise<TurnstileApi> {
	if (isLocalTurnstileHost())
		return Promise.reject(new Error('Turnstile is unavailable on localhost'))
	if (window.turnstile) return Promise.resolve(window.turnstile)
	pending ??= new Promise<TurnstileApi>((resolve, reject) => {
		const script = document.createElement('script')
		script.src = scriptUrl
		script.async = true
		const timeout = window.setTimeout(finish, 10_000)

		function finish() {
			window.clearTimeout(timeout)
			script.onload = null
			script.onerror = null
			if (window.turnstile) {
				resolve(window.turnstile)
			} else {
				script.remove()
				reject(new Error('Turnstile failed to load'))
			}
		}

		script.onload = finish
		script.onerror = finish
		document.head.append(script)
	}).catch((error) => {
		pending = undefined
		throw error
	})
	return pending
}
