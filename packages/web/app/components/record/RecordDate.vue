<script setup lang="ts">
import { useMounted } from '@vueuse/core'

import { useRecordDateNow } from '~/composables/useRecordDateNow'
import { getRecordDatePrimaryPercentage } from '~/utils/recordDate'

const props = withDefaults(
	defineProps<{
		datetime: string | number | Date
		showFullDate?: boolean
		tournament?: boolean
	}>(),
	{
		showFullDate: false,
	},
)

const now = useRecordDateNow()
const mounted = useMounted()
const timestamp = computed(() => {
	if (!props.tournament || !props.showFullDate) return null
	const date = new Date(props.datetime)
	return Number.isFinite(date.getTime()) ? date.toISOString() : null
})
const timestampFormatter = computed(
	() =>
		new Intl.DateTimeFormat('sv-SE', {
			dateStyle: 'short',
			timeStyle: 'short',
			timeZone: mounted.value ? undefined : 'UTC',
		}),
)
const dateStyle = computed(() => {
	const primaryPercentage = getRecordDatePrimaryPercentage(props.datetime, now.value.getTime())
	return {
		color: `color-mix(in oklab, var(--primary) ${primaryPercentage}%, var(--foreground))`,
	}
})
</script>

<template>
	<time v-if="timestamp" :datetime="timestamp" :style="dateStyle">
		{{ timestampFormatter.format(new Date(timestamp)).replaceAll('-', '/') }}
	</time>
	<NuxtTime
		v-else-if="showFullDate"
		:datetime="datetime"
		:style="dateStyle"
		date-style="medium"
		time-style="short"
	/>
	<NuxtTime
		v-else
		:datetime="datetime"
		:style="dateStyle"
		relative
		:numeric="tournament ? 'always' : 'auto'"
		relative-style="short"
	/>
</template>
