import { afterEach, expect, test, vi } from 'vitest'
import { computed, ref } from 'vue'

import { useFormatNumber } from '../../app/composables/useFormatNumber'

afterEach(() => vi.unstubAllGlobals())

test('formats zero, preserves fallback labels and follows locale changes', () => {
	const locale = ref('en-GB')
	vi.stubGlobal('useAppI18n', () => ({ locale }))
	vi.stubGlobal('computed', computed)
	const formatNumber = useFormatNumber('one-decimal', () => 'Unavailable')
	expect(formatNumber(null)).toBe('Unavailable')
	expect(formatNumber(0)).toBe('0')
	expect(formatNumber(1234.56)).toBe('1,234.6')
	locale.value = 'de-DE'
	expect(formatNumber(1234.56)).toBe('1.234,6')
})
