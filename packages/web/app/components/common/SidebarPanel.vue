<script setup lang="ts">
import type { TablerIconName } from '~/utils/icons'

defineProps<{ title?: string; icon?: TablerIconName; count?: string }>()
</script>

<template>
	<ShowcaseCard class="min-w-0 space-y-4 p-4">
		<div v-if="title" class="flex flex-wrap items-center justify-between gap-2">
			<h2 class="flex min-w-0 items-center gap-2 text-base font-bold text-highlighted">
				<TablerIcon v-if="icon" :name="icon" class="size-4 shrink-0 text-primary" />
				{{ title }}
			</h2>
			<UBadge
				v-if="count"
				color="neutral"
				variant="subtle"
				class="max-w-full whitespace-normal"
				>{{ count }}</UBadge
			>
		</div>
		<slot />
	</ShowcaseCard>
</template>
