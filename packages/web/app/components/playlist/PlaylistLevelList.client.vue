<script setup lang="ts">
import { useSortable } from '@vueuse/integrations/useSortable'

import type { LocalPlaylistLevel } from '~/types/app'

const store = usePlaylistsStore()
const toast = useToast()
const { t } = useAppI18n()
const list = useTemplateRef<HTMLElement>('list')
const levels = computed<LocalPlaylistLevel[]>({
	get: () => store.activePlaylist?.levels ?? [],
	set: (value) => store.setLevelOrder(value),
})

const sortDuration = useMotionDuration(150)
const { option } = useSortable(list, levels, {
	handle: '.playlist-drag-handle',
	animation: 0,
	watchElement: true,
})

// useSortable recreates its instance when the empty list becomes populated.
watch([list, sortDuration], () => option('animation', sortDuration.value), {
	flush: 'post',
	immediate: true,
})

function remove(uid: string) {
	const removed = store.removeLevel(uid)
	if (!removed) return
	toast.add({
		title: t('playlist.toasts.removed', { level: removed.level.Name }),
		actions: [
			{
				label: t('playlist.actions.undo'),
				onClick: () => store.addStoredLevel(removed.level, removed.index),
			},
		],
	})
}
</script>

<template>
	<UCard class="min-w-0 border-border bg-card/85" :ui="{ body: 'p-3 sm:p-6' }">
		<template #header>
			<div class="flex flex-wrap items-center justify-between gap-3">
				<h2 class="font-semibold text-highlighted">{{ t('playlist.levels.title') }}</h2>
				<UBadge color="neutral" variant="soft">
					{{ t('playlist.levels.count', { count: levels.length }) }}
				</UBadge>
			</div>
		</template>
		<div
			v-if="levels.length === 0"
			class="grid min-h-48 place-items-center rounded-xl border border-dashed border-border text-center"
		>
			<div>
				<UIcon name="i-tabler-playlist" class="mx-auto size-9 text-muted-foreground" />
				<p class="mt-3 font-medium text-highlighted">
					{{ t('playlist.levels.emptyTitle') }}
				</p>
				<p class="text-sm text-muted-foreground">
					{{ t('playlist.levels.emptyDescription') }}
				</p>
			</div>
		</div>
		<ul v-else ref="list" class="@container/playlist-list grid gap-2">
			<PlaylistLevelRow
				v-for="(level, index) in levels"
				:key="level.UID"
				:level="level"
				:index="index"
				:total="levels.length"
				@move="store.moveLevel"
				@remove="remove"
			/>
		</ul>
	</UCard>
</template>
