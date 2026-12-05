<template>
	<div class="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-20">
		<ZslCard
			v-for="(entry, index) in levels"
			:class="levels.length === 14 && index < 4 ? 'lg:col-span-5' : 'lg:col-span-4'"
			:key="entry.id"
			:to="link(entry.id)"
			:image-src="entry.level?.levelItems.nodes[0]?.imageUrl"
			:image-alt="entry.level?.levelItems.nodes[0]?.name ?? levelLabel"
			:shared-transition="{
				entity: 'zsl-level',
				entityId: entry.id,
				scope: transitionScope,
				preview: {
					title: entry.level?.levelItems.nodes[0]?.name ?? levelLabel,
					mediaUrl: entry.level?.levelItems.nodes[0]?.imageUrl ?? null,
					mediaAlt: entry.level?.levelItems.nodes[0]?.name ?? levelLabel,
				},
			}"
		>
			<template #title>
				<h3 class="line-clamp-2 font-black text-highlighted">
					{{ entry.level?.levelItems.nodes[0]?.name ?? levelLabel }}
				</h3>
			</template>
			<template #footer>
				<span class="font-semibold text-primary">{{ resultsLabel }}</span>
			</template>
		</ZslCard>
	</div>
</template>

<script setup lang="ts">
defineProps<{
	levels: Array<{
		id: number
		level?: {
			levelItems: { nodes: Array<{ name: string; imageUrl?: string | null }> }
		} | null
	}>
	link: (id: number) => string
	levelLabel: string
	resultsLabel: string
	transitionScope: string
}>()
</script>
