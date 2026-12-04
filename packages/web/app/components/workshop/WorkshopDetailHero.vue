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
		<NuxtLink :to="`/user/${workshop.authorSteamId}`" class="mt-2 inline-block text-sm text-muted-foreground hover:text-primary">{{ workshop.authorName || t('common.unknownAuthor') }}</NuxtLink>
		<template #facts>
			<div><dt class="text-xs font-semibold text-muted-foreground">{{ t('workshop.fileSize') }}</dt><dd class="mt-1 text-sm font-black tabular-nums">{{ fileSize }}</dd></div>
			<div><dt class="text-xs font-semibold text-muted-foreground">{{ t('workshop.published') }}</dt><dd class="mt-1 text-sm font-black"><NuxtTime :datetime="workshop.createdAt" :locale="locale" day="numeric" month="short" year="numeric" /></dd></div>
			<div><dt class="text-xs font-semibold text-muted-foreground">{{ t('workshop.updated') }}</dt><dd class="mt-1 text-sm font-black"><NuxtTime :datetime="workshop.updatedAt" :locale="locale" day="numeric" month="short" year="numeric" /></dd></div>
		</template>
		<template #actions>
			<UButton :to="`https://steamcommunity.com/sharedfiles/filedetails/?id=${workshop.workshopId}`" target="_blank" rel="noopener noreferrer">{{ t('workshop.viewOnSteam') }}</UButton>
		</template>
	</ShowcaseHeader>
</template>
