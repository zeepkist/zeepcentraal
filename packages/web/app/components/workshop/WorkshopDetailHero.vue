<script setup lang="ts">
import type { WorkshopSummary } from '~/types/app'
import { formatWorkshopFileSize } from '~/utils/workshop'

const props = defineProps<{ workshop: WorkshopSummary }>()
const { t, locale } = useAppI18n()
const fileSize = computed(() => formatWorkshopFileSize(props.workshop.fileSize, locale.value))
</script>

<template>
	<ShowcaseHeader :image-url="workshop.imageUrl" :image-alt="workshop.name" :fact-columns="3">
		<ShowcaseTitle :title="workshop.name" />
		<NuxtLink
			:to="`/user/${workshop.authorSteamId}`"
			class="mt-2 inline-block text-sm text-muted-foreground hover:text-primary"
			>{{ workshop.authorName || t('common.unknownAuthor') }}</NuxtLink
		>
		<template #facts>
			<ShowcaseFact :label="t('workshop.fileSize')" compact>{{ fileSize }}</ShowcaseFact>
			<ShowcaseFact :label="t('workshop.published')" compact
				><NuxtTime
					:datetime="workshop.createdAt"
					:locale="locale"
					day="numeric"
					month="short"
					year="numeric"
			/></ShowcaseFact>
			<ShowcaseFact :label="t('workshop.updated')" compact
				><NuxtTime
					:datetime="workshop.updatedAt"
					:locale="locale"
					day="numeric"
					month="short"
					year="numeric"
			/></ShowcaseFact>
		</template>
		<template #actions>
			<UButton
				:to="`https://steamcommunity.com/sharedfiles/filedetails/?id=${workshop.workshopId}`"
				target="_blank"
				rel="noopener noreferrer"
				>{{ t('workshop.viewOnSteam') }}</UButton
			>
		</template>
	</ShowcaseHeader>
</template>
