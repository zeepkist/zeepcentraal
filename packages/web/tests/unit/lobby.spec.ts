import { readFileSync } from 'node:fs'

import { describe, expect, test } from 'vitest'

import { isLobbySnapshot } from '../../app/composables/useLobbyFeed'

const page = readFileSync(new URL('../../app/pages/lobby/index.vue', import.meta.url), 'utf8')
const feed = readFileSync(new URL('../../app/composables/useLobbyFeed.ts', import.meta.url), 'utf8')

describe('lobby feed', () => {
	test('accepts complete public and private snapshots', () => {
		expect(
			isLobbySnapshot({
				status: 'live',
				updatedAt: '2026-08-18T12:00:00.000Z',
				staleSince: null,
				stats: { onlinePlayers: 10, lobbyCount: 2, playersInLobbies: 8 },
				lobbies: [
					{
						title: 'Room',
						isPublic: false,
						host: { name: 'Host', steamId: '76561198000000000' },
						players: 8,
						playerLimit: 64,
					},
				],
			}),
		).toBe(true)
	})

	test('rejects lobby snapshots missing privacy', () => {
		expect(
			isLobbySnapshot({
				status: 'live',
				stats: {},
				lobbies: [
					{
						title: 'Room',
						host: { name: 'Host', steamId: '1' },
						players: 1,
						playerLimit: 64,
					},
				],
			}),
		).toBe(false)
	})

	test('uses resilient SSE and lobby SEO', () => {
		expect(feed).toContain('new EventSource(`' + '$' + '{baseUrl}/lobby/events`)')
		expect(feed).toContain("events.addEventListener('snapshot'")
		expect(feed).toContain('onScopeDispose(() => events?.close())')
		expect(page).toContain("usePageSeo('lobby')")
	})
})
