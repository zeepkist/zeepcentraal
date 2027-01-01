export function createDecayPercentageFormatter(
	locale: string,
	maximumFractionDigits = 1,
	minimumFractionDigits = 0,
) {
	const formatter = new Intl.NumberFormat(locale, {
		style: 'percent',
		maximumFractionDigits,
		minimumFractionDigits,
	})
	const threshold = 10 ** -(maximumFractionDigits + 2)
	return {
		format(ratio: number) {
			if (ratio > 0 && ratio < threshold) return `< ${formatter.format(threshold)}`
			return formatter.format(ratio)
		},
	}
}
