<script setup lang="ts">
import type { WorkshopSummary } from '~/types/app'
import { formatWorkshopFileSize, isWorkshopId } from '~/utils/workshop'

const props = defineProps<{ workshop?: WorkshopSummary }>()
const { t, locale } = useAppI18n()
const target = computed(() =>
	props.workshop && isWorkshopId(props.workshop.workshopId)
		? `/workshop/${props.workshop.workshopId}`
		: undefined,
)
const metrics = computed(() => [
	{
		label: t('workshop.fileSize'),
		value:
			props.workshop?.fileSize == null
				? t('common.unavailable')
				: formatWorkshopFileSize(props.workshop.fileSize, locale.value),
	},
	{
		label: t('common.levels'),
		value:
			props.workshop?.levelCount == null
				? t('common.unavailable')
				: getNumberFormatter(locale.value).format(props.workshop.levelCount),
	},
])
</script>

<template>
	<LevelCardFrame
		class="transition-colors motion-hover motion-feedback hover:border-primary/50"
		:data-workshop-id="workshop?.workshopId"
		:aria-hidden="!workshop || undefined"
	>
		<template #media>
			<USkeleton v-if="!workshop" class="absolute inset-0 rounded-none" />
			<template v-else>
				<NuxtImg
					v-if="workshop.imageUrl"
					:src="workshop.imageUrl"
					alt=""
					format="avif"
					width="1600"
					height="900"
					sizes="100vw sm:50vw xl:25vw"
					class="size-full object-cover"
					loading="lazy"
				/>
				<TablerIcon
					v-else
					name="photo-off"
					class="absolute inset-0 m-auto size-8 text-muted-foreground"
					aria-hidden="true"
				/>
				<MediaCardDate :date="workshop.createdAt" :label="t('workshop.published')" />
			</template>
		</template>
		<div v-if="workshop" class="min-w-0">
			<h3 class="truncate font-bold" :title="workshop.name">
				<NuxtLink
					v-if="target"
					:to="target"
					class="after:absolute after:inset-0 after:rounded-xl hover:text-primary focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary"
					>{{ workshop.name }}</NuxtLink
				>
				<span v-else>{{ workshop.name }}</span>
			</h3>
			<p class="truncate text-sm text-muted-foreground">
				<NuxtLink
					v-if="workshop.authorSteamId && workshop.authorName"
					:to="`/user/${workshop.authorSteamId}`"
					class="relative z-10 hover:text-primary hover:underline"
					>{{ workshop.authorName }}</NuxtLink
				>
				<template v-else>{{ workshop.authorName || t('common.unknownAuthor') }}</template>
			</p>
		</div>
		<div v-else class="space-y-1">
			<USkeleton class="h-6 w-3/4" /><USkeleton class="h-5 w-28 max-w-full" />
		</div>
		<LevelCardStats :metrics="metrics" :pending="!workshop" :columns="2" />
	</LevelCardFrame>
</template>
