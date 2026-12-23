import { afterEach, describe, expect, test, vi } from 'vitest'

import {
	accessTokenExpiresAt,
	accessTokenRefreshAt,
	cookieHeaderFromSetCookies,
	fetchAuthenticatedBackend,
	getBackendBaseUrl,
	readRefreshableSessionCookies,
	readSessionCookies,
} from '../../server/utils/backend'
import { isCrossOriginRequest } from '../../server/utils/request'
import { createRequestEvent } from '../support/request-event'

const runtime = vi.hoisted(() => ({ backendUrl: '' }))
vi.mock('nuxt/server', async (importOriginal) => ({
	...(await importOriginal<typeof import('nuxt/server')>()),
	useRuntimeConfig: () => ({ ...runtime, public: { backendUrl: 'https://backend.example/' } }),
}))

afterEach(() => {
	runtime.backendUrl = ''
	vi.unstubAllGlobals()
})

function response(status: number, data?: unknown, setCookies: string[] = []) {
	const headers = new Headers({ 'content-type': 'application/json' })
	for (const value of setCookies) headers.append('set-cookie', value)
	return new Response(data === undefined ? null : JSON.stringify(data), { status, headers })
}

describe('web server auth and request guards', () => {
	test('uses private backend URL when configured', () => {
		runtime.backendUrl = 'http://backend.internal.test:3000'
		expect(getBackendBaseUrl()).toBe('http://backend.internal.test:3000')
	})
	test('schedules access refresh one minute before JWT expiry', () => {
		const payload = Buffer.from(JSON.stringify({ exp: 2_000_000_000 })).toString('base64url')
		expect(accessTokenExpiresAt(`zeepcentral_access_token=x.${payload}.x`)).toBe(
			2_000_000_000_000,
		)
		expect(accessTokenRefreshAt(`zeepcentral_access_token=x.${payload}.x`)).toBe(
			1_999_999_940_000,
		)
	})

	test('reads refreshable and complete server-issued web auth cookie tuples', () => {
		expect(
			readSessionCookies(
				'zeepcentral_steam_id=76561198000000000; zeepcentral_access_token=access; zeepcentral_refresh_token=refresh',
			),
		).toEqual({
			steamId: '76561198000000000',
			accessToken: 'access',
			refreshToken: 'refresh',
		})
		expect(
			readRefreshableSessionCookies(
				'zeepcentral_steam_id=76561198000000000; zeepcentral_refresh_token=refresh',
			),
		).toEqual({
			steamId: '76561198000000000',
			refreshToken: 'refresh',
		})
		expect(
			readSessionCookies(
				'zeepcentral_steam_id=76561198000000000; zeepcentral_access_token=access',
			),
		).toBeNull()
		expect(readRefreshableSessionCookies('zeepcentral_steam_id=76561198000000000')).toBeNull()
		expect(readSessionCookies('zeepcentral_refresh_token=%E0%A4%A')).toBeNull()
		expect(readRefreshableSessionCookies('zeepcentral_refresh_token=%E0%A4%A')).toBeNull()
	})

	test('turns refreshed Set-Cookie headers into a validation cookie header', () => {
		expect(
			cookieHeaderFromSetCookies([
				'zeepcentral_access_token=next-access; Path=/; HttpOnly',
				'zeepcentral_refresh_token=next-refresh; Path=/; HttpOnly',
				'zeepcentral_steam_id=76561198000000000; Path=/',
			]),
		).toBe(
			'zeepcentral_access_token=next-access; zeepcentral_refresh_token=next-refresh; zeepcentral_steam_id=76561198000000000',
		)
	})

	test('rejects cross-site and mismatched-origin API requests', () => {
		expect(isCrossOriginRequest(undefined, 'cross-site', 'https://zeepki.st')).toBe(true)
		expect(
			isCrossOriginRequest('https://example.com', 'same-origin', 'https://zeepki.st'),
		).toBe(true)
		expect(isCrossOriginRequest('https://zeepki.st', 'same-origin', 'https://zeepki.st')).toBe(
			false,
		)
		expect(isCrossOriginRequest(undefined, undefined, 'https://zeepki.st')).toBe(false)
	})

	test('retains JSON mutation body through authenticated refresh retry', async () => {
		const unauthorized = response(401, { code: 401 })
		const raw = vi
			.fn()
			.mockResolvedValueOnce(unauthorized)
			.mockResolvedValueOnce(
				response(204, undefined, [
					'zeepcentral_access_token=next-access; Path=/; HttpOnly',
					'zeepcentral_refresh_token=next-refresh; Path=/; HttpOnly',
					'zeepcentral_steam_id=76561198000000000; Path=/',
				]),
			)
			.mockResolvedValueOnce(response(204))
		vi.stubGlobal('fetch', raw)
		const body = { hash: '0123456789ABCDEF0123456789ABCDEF' }

		await fetchAuthenticatedBackend(
			createRequestEvent('/', {
				headers: {
					cookie: 'zeepcentral_steam_id=76561198000000000; zeepcentral_access_token=old; zeepcentral_refresh_token=refresh',
				},
			}),
			'/favourite/add',
			{ method: 'POST', body },
		)

		expect(raw).toHaveBeenCalledTimes(3)
		expect(unauthorized.bodyUsed).toBe(true)
		expect(raw.mock.calls[0]?.[1]).toMatchObject({ method: 'POST', body: JSON.stringify(body) })
		expect(raw.mock.calls[2]?.[1]).toMatchObject({ method: 'POST', body: JSON.stringify(body) })
		expect(new Headers(raw.mock.calls[2]?.[1]?.headers).get('cookie')).toContain(
			'zeepcentral_access_token=next-access',
		)
	})

	test('propagates authenticated backend errors with response data', async () => {
		const data = { code: 123, message: 'nope' }
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(422, data)))
		await expect(
			fetchAuthenticatedBackend(createRequestEvent(), '/favourite/remove', {
				method: 'POST',
				body: { hash: '0123456789ABCDEF0123456789ABCDEF' },
			}),
		).rejects.toMatchObject({
			statusCode: 422,
			statusMessage: 'Authenticated backend request failed',
			data,
		})
	})
	test('preserves GET query and forwards refreshed cookies on retry', async () => {
		const raw = vi
			.fn()
			.mockResolvedValueOnce(response(401))
			.mockResolvedValueOnce(
				response(200, undefined, ['zeepcentral_access_token=new; Path=/']),
			)
			.mockResolvedValueOnce(response(200, { votes: [[42], [], []] }))
		vi.stubGlobal('fetch', raw)
		const result = await fetchAuthenticatedBackend(
			createRequestEvent('/', {
				headers: {
					cookie: 'zeepcentral_steam_id=76561198000000000; zeepcentral_access_token=old; zeepcentral_refresh_token=refresh',
				},
			}),
			'/super-league/vote',
			{
				method: 'GET',
				query: { roundId: '50' },
			},
		)
		expect(result).toEqual({ votes: [[42], [], []] })
		expect(new Headers(raw.mock.calls[2]?.[1]?.headers).get('cookie')).toContain(
			'zeepcentral_access_token=new',
		)
		expect(raw.mock.calls[2]?.[1]).toMatchObject({
			method: 'GET',
		})
		expect(raw.mock.calls[2]?.[0]).toBe('https://backend.example/super-league/vote?roundId=50')
	})
})
