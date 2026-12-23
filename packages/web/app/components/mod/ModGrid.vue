<template>
	<div
		class="grid gap-4"
		:class="!singleColumn && 'sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4'"
	>
		<ModCardSkeleton v-for="index in pending ? 6 : 0" :key="index" />
		<ModCard
			v-for="mod in mods"
			:key="mod.id"
			:mod="mod"
			:transition-scope="transitionScope"
			v-bind="labels"
		/>
	</div>
</template>

<script setup lang="ts">
import type { ModSummary } from '~/types/mod'

defineProps<{
	mods: readonly ModSummary[]
	pending?: boolean
	singleColumn?: boolean
	transitionScope: string
	labels: {
		versionLabel: string
		sizeLabel: string
		downloadsLabel: string
		ratingLabel: string
		updatedLabel: string
		openModioLabel: string
		unavailableLabel: string
	}
}>()
</script>
