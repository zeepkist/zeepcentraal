<script setup lang="ts">
const props = defineProps<{ date?: string | null; label: string }>()
const { locale } = useAppI18n()
const formatter = computed(
	() => new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeZone: 'UTC' }),
)
const formatted = computed(() => {
	const timestamp = props.date ? Date.parse(props.date) : Number.NaN
	return Number.isFinite(timestamp) ? formatter.value.format(timestamp) : undefined
})
</script>

<template>
	<span
		v-if="formatted && date"
		class="pointer-events-none absolute right-2 bottom-2 z-10 rounded-md bg-black/75 px-2 py-1 text-xs font-bold text-white"
	>
		<span class="sr-only">{{ label }} </span><time :datetime="date">{{ formatted }}</time>
	</span>
</template>
