import { expect, test } from '@playwright/test'

for (const route of ['totd', 'totw', 'totm']) {
	test(`season facts ${route}`, async ({ page }) => {
		await page.goto(`/${route}/overall`)
		const facts = page.locator('main dl').filter({ hasText: 'Competitors' }).first()
		await expect(facts.locator('dt')).toHaveText(['Events', 'Competitors', 'Last updated'])
		await expect(facts.locator('dd').nth(1)).toHaveText('51')
		expect(
			await facts.evaluate(
				(el) => getComputedStyle(el).gridTemplateColumns.split(' ').length,
			),
		).toBe(3)
		await page.goto(`/${route}/overall?overallAfter=overall-50`)
		await expect(facts.locator('dd').nth(1)).toHaveText('51')
	})
}
