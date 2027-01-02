<template>
	<div
		class="w-full overflow-hidden bg-muted"
		:class="featured ? 'aspect-video' : 'aspect-[2.15]'"
		data-shared-transition-source="media"
	>
		<NuxtImg
			v-if="level.imageUrl"
			:src="level.imageUrl"
			:alt="level.name"
			format="avif"
			width="1600"
			height="900"
			:sizes="featured ? '100vw md:50vw' : '100vw sm:50vw xl:33vw'"
			class="size-full object-cover"
			loading="lazy"
		/>
		<div v-else class="grid size-full place-items-center">
			<TablerIcon name="photo-off" class="size-10 text-muted-foreground" />
		</div>
	</div>
</template>

<script setup lang="ts">
import type { TournamentLevel } from '~/types/tournament'

defineProps<{ level: TournamentLevel; featured?: boolean }>()
</script>
