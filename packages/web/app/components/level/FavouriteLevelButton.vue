<script setup lang="ts">
import type { LevelSummary } from '~/types/app'

const props = withDefaults(
	defineProps<{
		level: LevelSummary
		size?: 'sm' | 'md' | 'lg'
		showcase?: boolean
	}>(),
	{ size: 'md' },
)

const session = useSessionStore()
const favouriteState = useLevelFavouriteState()
const toast = useToast()
const { t } = useAppI18n()
const target = computed(() =>
	session.user
		? {
				id: props.level.id,
				xxHash: props.level.xxHash,
				favourited: props.level.favourited,
				userId: session.user.id,
			}
		: null,
)

watch(
	target,
	(value) => {
		if (value) favouriteState.initialize(value)
	},
	{ immediate: true },
)

const favourited = computed(() =>
	target.value ? favouriteState.isFavourited(target.value) : false,
)
const pending = computed(() => (target.value ? favouriteState.isPending(target.value) : false))
const accessibleLabel = computed(() =>
	favourited.value
		? t('favourites.actions.remove', { level: props.level.name })
		: t('favourites.actions.add', { level: props.level.name }),
)

async function toggle() {
	if (!target.value) return
	try {
		await favouriteState.toggle(target.value)
	} catch {
		toast.add({
			title: t('favourites.toasts.failed.title'),
			description: t('favourites.toasts.failed.description'),
			color: 'error',
		})
	}
}
</script>

<template>
	<UButton
		v-if="session.user"
		color="neutral"
		variant="soft"
		:loading="pending"
		:disabled="pending"
		:size="size"
		square
		:aria-label="accessibleLabel"
		:title="accessibleLabel"
		class="shrink-0 text-pink-500 hover:bg-pink-500/15 hover:text-pink-600 dark:text-pink-400 dark:hover:text-pink-300"
		:class="showcase ? 'bg-pink-500/10 text-pink-700 dark:text-pink-300' : undefined"
		@click.prevent.stop="toggle"
	>
		<svg
			v-if="!pending && showcase && favourited"
			class="size-5"
			viewBox="0 0 24 24"
			fill="currentColor"
			aria-hidden="true"
		>
			<path
				d="M6.979 3.074a6 6 0 0 1 4.988 1.425l.037 .033l.034 -.03a6 6 0 0 1 4.733 -1.44l.246 .036a6 6 0 0 1 3.364 10.008l-.18 .185l-.048 .041l-7.45 7.379a1 1 0 0 1 -1.313 .082l-.094 -.082l-7.493 -7.422a6 6 0 0 1 3.176 -10.215z"
			/>
		</svg>
		<TablerIcon v-else-if="!pending" :name="favourited ? 'heart-off' : 'heart'" />
	</UButton>
</template>
