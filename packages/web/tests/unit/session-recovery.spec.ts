import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'

import { useAccountActions } from '../../app/composables/useAccountActions'
import { useSessionRecovery } from '../../app/composables/useSessionRecovery'
import { useSessionStore } from '../../app/stores/session'

const user = { id: 1, steamId: '76561198000000000', steamName: 'Auth fixture' }
const scopes: ReturnType<typeof effectScope>[] = []

function setup(channelClass?: unknown) {
	vi.useFakeTimers()
	vi.setSystemTime(2_000_000_000_000)
	vi.stubGlobal('ref', ref)
	vi.stubGlobal('BroadcastChannel', channelClass)
	vi.stubGlobal('navigator', {})
	setActivePinia(createPinia())
	const session = useSessionStore()
	session.setUser(user)
	session.resolved = true
	const refreshAt = ref<number | null>(Date.now() + 60_000)
	let serverRefreshAt = refreshAt.value
	const load = vi.fn().mockImplementation(async () => ({
		user,
		isAdmin: false,
		refreshAt: serverRefreshAt,
	}))
	const fetcher = vi.fn().mockImplementation(async () => {
		serverRefreshAt = Date.now() + 600_000
		return { refreshAt: serverRefreshAt }
	})
	const windowTarget = new EventTarget()
	const documentTarget = Object.assign(new EventTarget(), { visibilityState: 'visible' })
	vi.stubGlobal('window', windowTarget)
	vi.stubGlobal('document', documentTarget)
	vi.stubGlobal('$fetch', fetcher)
	const scope = effectScope()
	scopes.push(scope)
	const recovery = scope.run(() => {
		const recovery = useSessionRecovery(session, refreshAt, load)
		recovery.listen()
		return recovery
	})
	if (!recovery) throw new Error('Session recovery scope inactive')
	return { session, refreshAt, load, fetcher, windowTarget, documentTarget, recovery, scope }
}

afterEach(() => {
	for (const scope of scopes.splice(0)) scope.stop()
	vi.useRealTimers()
	vi.unstubAllGlobals()
})

describe('session recovery', () => {
	it('refreshes admin status and preserves it through a profile update', async () => {
		const flow = setup()
		flow.load.mockResolvedValueOnce({ user, isAdmin: true, refreshAt: flow.refreshAt.value })
		await flow.recovery.refresh()
		expect(flow.session.isAdmin).toBe(true)
		flow.session.setUser({ ...user, discordId: '-1' })
		expect(flow.session.isAdmin).toBe(true)
		await flow.recovery.refresh()
		expect(flow.session.isAdmin).toBe(false)
		flow.session.setUser(user, true)
		flow.session.setUser({ ...user, id: 2 })
		expect(flow.session.isAdmin).toBe(false)
	})

	it('rechecks shared cookies after waiting for another tab instead of rotating again', async () => {
		const flow = setup()
		let grant!: () => void
		vi.stubGlobal('navigator', {
			locks: {
				request: (_name: string, operation: () => Promise<unknown>) =>
					new Promise((resolve) => {
						grant = () => resolve(operation())
					}),
			},
		})
		const refreshing = flow.recovery.refresh(true)
		await Promise.resolve()
		flow.load.mockResolvedValueOnce({ user, isAdmin: false, refreshAt: Date.now() + 600_000 })
		grant()
		await refreshing
		expect(flow.fetcher).not.toHaveBeenCalled()
		expect(flow.refreshAt.value).toBe(Date.now() + 600_000)
	})

	it('waits for in-flight verification before applying another tab update, without rebroadcasting', async () => {
		const channels: { onmessage?: (event: { data: string }) => void }[] = []
		const postMessage = vi.fn()
		class Channel {
			onmessage?: (event: { data: string }) => void
			constructor() {
				channels.push(this)
			}
			postMessage = postMessage
			close() {}
		}
		const flow = setup(Channel)
		let finish!: (value: unknown) => void
		flow.load.mockImplementationOnce(
			() =>
				new Promise((resolve) => {
					finish = resolve
				}),
		)
		const refreshing = flow.recovery.refresh()
		await Promise.resolve()
		channels[0]?.onmessage?.({ data: 'updated' })
		finish({ user: null, isAdmin: false, refreshAt: null })
		await refreshing
		await Promise.resolve()
		await flow.session.waitForSessionRefresh()
		expect(flow.session.user).toEqual(user)
		expect(postMessage).not.toHaveBeenCalled()
	})

	it('invalidates delayed session response when another tab logs out', async () => {
		let receive: ((event: { data: string }) => void) | undefined
		class Channel {
			set onmessage(handler: (event: { data: string }) => void) {
				receive = handler
			}
			postMessage() {}
			close() {}
		}
		const flow = setup(Channel)
		let finish!: (value: unknown) => void
		flow.load.mockImplementationOnce(
			() =>
				new Promise((resolve) => {
					finish = resolve
				}),
		)
		const refreshing = flow.recovery.refresh()
		await Promise.resolve()
		receive?.({ data: 'logout' })
		finish({ user, isAdmin: false, refreshAt: Date.now() + 600_000 })
		await refreshing
		expect(flow.session.user).toBeNull()
		expect(flow.refreshAt.value).toBeNull()
	})
	it('refreshes before expiry and installs the next timer', async () => {
		const flow = setup()
		await vi.advanceTimersByTimeAsync(60_000)
		expect(flow.fetcher).toHaveBeenCalledOnce()
		expect(flow.load).toHaveBeenCalledTimes(2)
		expect(flow.session.user).toEqual(user)
		expect(flow.session.pending).toBe(false)
		await vi.advanceTimersByTimeAsync(600_000)
		expect(flow.fetcher).toHaveBeenCalledTimes(2)
	})

	it.each(['focus', 'pageshow', 'online', 'visibilitychange'])(
		'recovers overdue session on %s without waiting for suspended timer',
		async (event) => {
			const flow = setup()
			vi.setSystemTime(Date.now() + 120_000)
			const target = event === 'visibilitychange' ? flow.documentTarget : flow.windowTarget
			target.dispatchEvent(new Event(event))
			await flow.session.waitForSessionRefresh()
			expect(flow.fetcher).toHaveBeenCalledOnce()
			expect(flow.load).toHaveBeenCalledTimes(2)
			expect(flow.refreshAt.value).toBeGreaterThan(Date.now())
		},
	)

	it('coalesces timer, focus, and manual refresh', async () => {
		const flow = setup()
		let finish!: () => void
		flow.fetcher.mockImplementation(
			() =>
				new Promise<void>((resolve) => {
					finish = resolve
				}),
		)
		await vi.advanceTimersByTimeAsync(60_000)
		flow.windowTarget.dispatchEvent(new Event('focus'))
		flow.windowTarget.dispatchEvent(new Event('pageshow'))
		const manual = flow.recovery.refresh()
		expect(flow.fetcher).toHaveBeenCalledOnce()
		finish()
		await manual
		expect(flow.load).toHaveBeenCalledTimes(2)
	})

	it('does not refresh fresh sessions or hidden tabs on focus', async () => {
		const flow = setup()
		flow.windowTarget.dispatchEvent(new Event('focus'))
		vi.setSystemTime(Date.now() + 120_000)
		flow.documentTarget.visibilityState = 'hidden'
		flow.windowTarget.dispatchEvent(new Event('focus'))
		await Promise.resolve()
		expect(flow.fetcher).not.toHaveBeenCalled()
	})

	it('shows signed out on refresh failure, then recovers with saved cookies', async () => {
		const flow = setup()
		flow.session.setUser(user, true)
		flow.fetcher.mockRejectedValueOnce(new Error('Network unavailable'))
		await vi.advanceTimersByTimeAsync(60_000)
		expect(flow.session.user).toBeNull()
		expect(flow.session.isAdmin).toBe(false)
		expect(flow.refreshAt.value).toBeNull()
		flow.windowTarget.dispatchEvent(new Event('online'))
		await flow.session.waitForSessionRefresh()
		expect(flow.session.user).toEqual(user)
		expect(flow.fetcher).toHaveBeenCalledOnce()
		expect(flow.load).toHaveBeenCalledTimes(2)
	})

	it('clears user on failed verification and manual refresh still works', async () => {
		const flow = setup()
		flow.load.mockResolvedValueOnce({ user: null, isAdmin: false, refreshAt: null })
		await flow.recovery.refresh()
		expect(flow.session.user).toBeNull()
		await flow.recovery.refresh()
		expect(flow.session.user).toEqual(user)
	})

	it('waits for delayed refresh before logout clears cookies and rejects delayed user', async () => {
		const flow = setup()
		flow.session.setUser(user, true)
		let finish!: (value: unknown) => void
		flow.load.mockImplementationOnce(
			() =>
				new Promise((resolve) => {
					finish = resolve
				}),
		)
		const refreshing = flow.recovery.refresh()
		await Promise.resolve()
		vi.stubGlobal('useRuntimeConfig', () => ({ public: {} }))
		vi.stubGlobal('useRoute', () => ({ fullPath: '/' }))
		vi.stubGlobal('useSessionStore', () => flow.session)
		vi.stubGlobal('useState', () => flow.refreshAt)
		vi.stubGlobal('useAuthReturnPath', () => ({ save: vi.fn() }))
		vi.stubGlobal('navigateTo', vi.fn())
		const logout = useAccountActions().logout()
		flow.windowTarget.dispatchEvent(new Event('focus'))
		expect(flow.session.user).toBeNull()
		expect(flow.session.isAdmin).toBe(false)
		expect(flow.fetcher).not.toHaveBeenCalled()
		finish({ user, isAdmin: true, refreshAt: Date.now() + 600_000 })
		await Promise.all([refreshing, logout])
		expect(flow.session.user).toBeNull()
		expect(flow.session.isAdmin).toBe(false)
		expect(flow.refreshAt.value).toBeNull()
		expect(flow.fetcher).toHaveBeenCalledWith('/api/auth/logout', expect.anything())
	})

	it('removes listeners and timers on disposal and ignores delayed results', async () => {
		const flow = setup()
		let finish!: (value: unknown) => void
		flow.load.mockImplementationOnce(
			() =>
				new Promise((resolve) => {
					finish = resolve
				}),
		)
		const refreshing = flow.recovery.refresh()
		await Promise.resolve()
		flow.scope.stop()
		finish({ user: null, isAdmin: false, refreshAt: null })
		await refreshing
		flow.windowTarget.dispatchEvent(new Event('online'))
		await vi.advanceTimersByTimeAsync(600_000)
		expect(flow.session.user).toEqual(user)
		expect(flow.load).toHaveBeenCalledOnce()
		expect(flow.fetcher).not.toHaveBeenCalled()
		await nextTick()
	})
})
