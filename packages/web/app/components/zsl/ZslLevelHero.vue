<script setup lang="ts">
defineProps<{
	title: string
	context: string
	imageSrc?: string | null
	levelUrl?: string
	workshopUrl?: string
	competitorCount: number
	eventDate?: string | null
	transitionId: string | number
	labels: { openLevel: string; workshop: string; competitors: string; playedOn: string }
}>()
</script>

<template>
	<ZslShowcase
		:title="title"
		:context="context"
		:image-url="imageSrc"
		:shared-transition="{ entity: 'zsl-level', id: transitionId }"
	>
		<template #facts>
			<ShowcaseFact :label="labels.competitors">{{ competitorCount }}</ShowcaseFact>
			<ShowcaseFact v-if="eventDate" :label="labels.playedOn"
				><NuxtTime :datetime="eventDate" date-style="medium"
			/></ShowcaseFact>
		</template>
		<template v-if="levelUrl || workshopUrl" #actions>
			<UButton v-if="levelUrl" :to="levelUrl" icon="i-tabler-chart-bar">{{
				labels.openLevel
			}}</UButton>
			<UButton
				v-if="workshopUrl"
				:to="workshopUrl"
				target="_blank"
				rel="noopener"
				color="neutral"
				variant="soft"
				icon="i-tabler-brand-steam"
				>{{ labels.workshop }}</UButton
			>
		</template>
	</ZslShowcase>
</template>
