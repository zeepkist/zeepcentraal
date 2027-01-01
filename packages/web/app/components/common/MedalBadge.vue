<script setup lang="ts">
import { MEDALS } from '~/utils/medals'
import { formatTime } from '~/utils/recordTime'

const props = defineProps<{
	tier?: number | null
	thresholdMs?: number | null
	compact?: boolean
}>()
const { t } = useAppI18n()
const medal = computed(() => MEDALS.find((value) => value.tier === props.tier))
const title = computed(() => {
	if (!medal.value) return t('medals.none')
	const label = t(medal.value.labelKey)
	return props.thresholdMs == null ? label : `${label} · ${formatTime(props.thresholdMs / 1000)}`
})
</script>

<template>
	<span
		class="relative inline-flex h-[1em] shrink-0 items-center justify-center align-middle"
		:class="compact ? 'w-6' : 'w-8'"
	>
		<img
			v-if="medal"
			:src="medal.src"
			:alt="t(medal.labelKey)"
			:title="title"
			width="32"
			height="32"
			class="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 object-contain"
			:class="compact ? 'size-6' : 'size-8'"
		/>
		<span v-else class="text-muted-foreground" :title="t('medals.none')">—</span>
	</span>
</template>
