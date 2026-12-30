import { readFileSync } from 'node:fs'

import { describe, expect, test } from 'vitest'

const footer = readFileSync(
	new URL('../../app/components/layout/AppFooter.vue', import.meta.url),
	'utf8',
)
const contentConfig = readFileSync(new URL('../../content.config.ts', import.meta.url), 'utf8')
const terms = readFileSync(new URL('../../content/legal/terms.md', import.meta.url), 'utf8')
const privacy = readFileSync(new URL('../../content/legal/privacy.md', import.meta.url), 'utf8')
const en = JSON.parse(
	readFileSync(new URL('../../i18n/locales/en.json', import.meta.url), 'utf8'),
) as {
	footer: Record<string, unknown>
	pages: Record<string, unknown>
}

describe('footer and legal pages', () => {
	test('uses NuxtUI footer columns with requested destinations', () => {
		expect(footer).toContain('<UFooter')
		expect(footer).toContain('<UFooterColumns')
		expect(footer).toContain("'/terms'")
		expect(footer).toContain("'/privacy'")
		expect(footer).toContain('https://github.com/zeepkist/zeepcentraal')
		expect(footer).toContain('https://discord.gg/WjRuWGRnGp')
		expect(footer).toContain('https://discord.gg/zEeHqdPQWQ')
		expect(footer).toContain("rel: 'noopener noreferrer'")
	})

	test('keeps footer copy in English i18n', () => {
		expect(en.footer).toMatchObject({
			copyrightZeepCentraal: '© 2023 ZeepCentraal — Akane.',
			copyrightZeepkist: 'Zeepkist © Yannic Geurts.',
			disclaimer:
				'ZeepCentraal is not affiliated with Zeepkist, Yannic Geurts, or Steelpan Interactive.',
		})
		expect(en.pages).toHaveProperty('terms')
		expect(en.pages).toHaveProperty('privacy')
	})

	test('registers both legal documents with their update date and privacy contact', () => {
		expect(contentConfig).toContain("source: 'legal/**/*.md'")
		for (const document of [terms, privacy]) {
			expect(document).toMatch(/^\*\*Last updated: \d{2}\/\d{2}\/\d{4}\*\*$/m)
			expect(document).toContain('[privacy@zeepki.st](mailto:privacy@zeepki.st)')
			expect(document).not.toMatch(/account deletion|delete your (?:ZeepCentraal )?account/i)
		}
		expect(terms).toContain('## 12. Contact')
		expect(terms).toContain('[Privacy Policy](/privacy)')
	})

	test('explains Steam identity, optional Discord linking and competitive records', () => {
		expect(terms).toContain('Steam identity without separate registration')
		for (const document of [terms, privacy]) {
			expect(document).toContain('unlink Discord')
			expect(document).toContain('Steam IDs')
			expect(document).toContain('Zeepkist Super League')
			expect(document).toContain('thumbnails, level files and')
			expect(document).toMatch(/made private|makes it private/)
		}
	})

	test('distinguishes legitimate interests, objections and erasure safeguards', () => {
		expect(privacy).toContain('data controller for ZeepCentraal')
		expect(privacy).toContain('Article 6(1)(f)')
		expect(privacy).toContain('## Your right to object')
		expect(privacy).toContain('Article 21 UK GDPR')
		expect(privacy).toContain('## Erasure and other rights')
		expect(privacy).toContain('Article 17')
		expect(privacy).toContain('Player #12345')
		expect(privacy).toContain('not anonymous')
		expect(privacy).toContain('superseded personal bests')
		expect(privacy).toContain('may still be downloadable')
		expect(privacy).toContain('prevent automatic restoration')
		expect(privacy).toContain('authenticate through GTR (including automatic sign-in)')
		expect(privacy).not.toContain('submit a new accepted GTR record')
		expect(privacy).not.toContain('Article 17(3)(d)')
	})
})
