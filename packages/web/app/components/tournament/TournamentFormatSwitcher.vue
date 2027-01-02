<script setup lang="ts">
import type { TrackTournamentType } from '~/types/tournament'

const props = defineProps<{
	modelValue: TrackTournamentType
	linkFor?: (type: TrackTournamentType) => string
	fullWidth?: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [type: TrackTournamentType] }>()
const { t } = useAppI18n()
const formats = computed(
	() =>
		[
			{ type: 2, label: t('tournaments.formats.day') },
			{ type: 0, label: t('tournaments.formats.week') },
			{ type: 1, label: t('tournaments.formats.month') },
		] as const,
)

function formatClass(type: TrackTournamentType) {
	return [
		'rounded-lg px-1.5 py-1.5 text-xs font-bold hover:bg-muted hover:text-highlighted sm:px-4 sm:text-sm',
		props.modelValue === type ? 'bg-muted text-highlighted' : 'text-muted-foreground',
	]
}
</script>

<template>
	<component
		:is="linkFor ? 'nav' : 'div'"
		:role="linkFor ? undefined : 'group'"
		:aria-label="t('tournaments.formatNavigation')"
		class="shrink-0 rounded-xl border border-border bg-card p-0.5 sm:gap-1 sm:p-1"
		:class="fullWidth ? 'grid w-full grid-cols-3' : 'inline-flex'"
	>
		<template v-for="format in formats" :key="format.type">
			<NuxtLink
				v-if="linkFor"
				:to="linkFor(format.type)"
				:aria-current="modelValue === format.type ? 'page' : undefined"
				:class="formatClass(format.type)"
			>
				<span :data-tab-label="format.label">{{ format.label }}</span>
			</NuxtLink>
			<button
				v-else
				type="button"
				:aria-pressed="modelValue === format.type"
				:class="formatClass(format.type)"
				@click="emit('update:modelValue', format.type)"
			>
				{{ format.label }}
			</button>
		</template>
	</component>
</template>
