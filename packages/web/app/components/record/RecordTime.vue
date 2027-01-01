<script setup lang="ts">
import { adventureRecordMilliseconds, formatAdventureTime } from '~/utils/adventureLeaderboard'
import { formatTime } from '~/utils/recordTime'

defineOptions({ inheritAttrs: false })
const props = defineProps<{
	time: number
	medal?: number | null
	deltaFrom?: number
	deltaLabel?: string
	adventure?: boolean
}>()

const clock = computed(() => (props.adventure ? 'padded' : 'minutes'))
</script>

<template>
	<span
		class="inline-flex items-center gap-3 text-right align-middle whitespace-nowrap tabular-nums"
	>
		<UTooltip :ui="{ content: 'h-auto py-2' }">
			<span data-record-time :class="{ 'py-px': deltaFrom !== undefined }">
				<span v-bind="$attrs">{{
					adventure
						? formatAdventureTime(adventureRecordMilliseconds(time))
						: formatTime(time)
				}}</span>
				<span
					v-if="deltaFrom !== undefined"
					class="-mt-0.5 block leading-[1.125] font-normal text-muted-foreground"
					><span v-if="deltaLabel" class="sr-only">{{ deltaLabel }} </span
					>{{ formatTime(time, { deltaFrom }) }}</span
				>
			</span>
			<template #content>
				<span class="text-right tabular-nums">
					<strong class="block">{{
						formatTime(time, { fullPrecision: true, clock })
					}}</strong>
					<span v-if="deltaFrom !== undefined" class="block text-muted-foreground">{{
						formatTime(time, { deltaFrom, fullPrecision: true })
					}}</span>
				</span>
			</template>
		</UTooltip>
		<MedalBadge v-if="medal !== undefined" :tier="medal" class="-mx-1" />
	</span>
</template>
