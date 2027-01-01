import { getNumberFormatter, type NumberFormatPreset } from '~/utils/intlFormatters'

export function useFormatNumber(preset: NumberFormatPreset = 'default', unavailable = () => '—') {
	const { locale } = useAppI18n()
	const formatter = computed(() => getNumberFormatter(locale.value, preset))
	return (value: number | null | undefined) =>
		value == null ? unavailable() : formatter.value.format(value)
}
