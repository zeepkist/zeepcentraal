<script setup lang="ts">
import { getDateTimeFormatter } from '~/utils/intlFormatters'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ datetime: string | number | Date }>()
const { locale, t } = useAppI18n()

const tooltip = computed(() => {
	const date = new Date(props.datetime)

	if (!Number.isFinite(date.getTime())) return ''

	const language = locale.value === 'en' ? 'en-GB' : locale.value

	return t('common.dateAtTime', {
		date: getDateTimeFormatter(language, 'medium').format(date),
		time: getDateTimeFormatter(language, 'short-time').format(date),
	})
})
</script>

<template>
	<UTooltip>
		<NuxtTime v-bind="$attrs" :datetime="datetime" relative :title="false" />
		<template #content>{{ tooltip }}</template>
	</UTooltip>
</template>
