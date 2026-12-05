<template>
	<SectionNavigation v-slot="{ listClass, itemClass }" :label="label">
		<UTabs
			:model-value="modelValue"
			:items="options"
			:aria-label="label"
			:content="false"
			activation-mode="manual"
			variant="link"
			:ui="{
				list: `${listClass} m-0 border-0 p-0`,
				trigger: `${itemClass} min-h-0 rounded-none data-[state=inactive]:text-muted-foreground data-[state=active]:border-primary data-[state=active]:text-highlighted`,
				indicator: 'hidden',
			}"
			@update:model-value="$emit('update:modelValue', $event as RecordHistoryView)"
		/>
	</SectionNavigation>
</template>

<script setup lang="ts">
import type { RecordHistoryView } from '~/utils/recordHistory'

defineProps<{
	label: string
	modelValue: RecordHistoryView
	options: Array<{ value: RecordHistoryView; label: string }>
}>()

defineEmits<{
	'update:modelValue': [value: RecordHistoryView]
}>()
</script>
