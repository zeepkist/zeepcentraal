import { expect, test } from 'vitest'

import { formatTime } from '../../app/utils/recordTime'

test('rounds to milliseconds before splitting minutes', () => {
	expect(formatTime(61.123456)).toBe('1:01.123')
	expect(formatTime(59.9999)).toBe('1:00.000')
	expect(formatTime(60)).toBe('1:00.000')
})

test('signs gaps including a zero reference, ties and minute rollovers', () => {
	expect(formatTime(0.01, { deltaFrom: 0 })).toBe('+0.010')
	expect(formatTime(10, { deltaFrom: 10 })).toBe('—')
	expect(formatTime(9.9, { deltaFrom: 10 })).toBe('-0.100')
	expect(formatTime(1, { deltaFrom: 60.9999 })).toBe('-1:00.000')
	expect(formatTime(61.0000001, { deltaFrom: 61, fullPrecision: true })).toBe('+0.0000001')
})

test.each(['minutes', 'hours', 'padded'] as const)(
	'omits unused delta units with %s clocks',
	(clock) => {
		expect(formatTime(60.432, { clock, deltaFrom: 60 })).toBe('+0.432')
		expect(formatTime(60, { clock, deltaFrom: 65.4321, fullPrecision: true })).toBe('-5.4321')
		expect(formatTime(61.432, { clock, deltaFrom: 0 })).toBe('+1:01.432')
		expect(formatTime(3601.432, { clock, deltaFrom: 0 })).toBe('+1:00:01.432')
	},
)

test('distinguishes exact ties from gaps below one millisecond', () => {
	expect(formatTime(61, { deltaFrom: 61 })).toBe('—')
	expect(formatTime(61.0000001, { deltaFrom: 61 })).toBe('< +0.001')
	expect(formatTime(61.0009, { deltaFrom: 61 })).toBe('< +0.001')
	expect(formatTime(60.9991, { deltaFrom: 61 })).toBe('> -0.001')
	expect(formatTime(61.001, { deltaFrom: 61 })).toBe('+0.001')
	expect(formatTime(60.999, { deltaFrom: 61 })).toBe('-0.001')
})

test.each([
	[59.999999, '0:59.999999'],
	[61.123456789, '1:01.123456789'],
	[120.000001, '2:00.000001'],
	[65.1, '1:05.100'],
	[60, '1:00.000'],
] as const)('formats %s seconds without rounding record precision', (seconds, expected) => {
	expect(formatTime(seconds, { fullPrecision: true })).toBe(expected)
})
