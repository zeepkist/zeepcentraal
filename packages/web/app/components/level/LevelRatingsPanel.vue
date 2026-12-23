<script setup lang="ts">
import type { VoteDistributionCounts, VoteDistributionValue } from '~/utils/voteDistribution'

const props = defineProps<{
	hash: string
	counts: VoteDistributionCounts
	signedIn: boolean
	eligible: boolean
	ready: boolean
	selected?: number | null
}>()
const emit = defineEmits<{ saved: [] }>()
const { t } = useAppI18n()
const pending = shallowRef(false)
const error = shallowRef(false)
const submitted = shallowRef<VoteDistributionValue>()
watch(
	() => props.selected,
	() => {
		submitted.value = undefined
	},
)

async function rate(value: VoteDistributionValue) {
	if (
		!props.eligible ||
		!props.ready ||
		pending.value ||
		(submitted.value ?? props.selected) === value
	)
		return
	pending.value = true
	error.value = false
	try {
		await $fetch('/api/level/vote', { method: 'POST', body: { hash: props.hash, value } })
		submitted.value = value
		emit('saved')
	} catch {
		error.value = true
	} finally {
		pending.value = false
	}
}
</script>

<template>
	<section class="space-y-3" aria-labelledby="level-ratings-title">
		<h2 id="level-ratings-title" class="text-xl font-black">
			{{ t('ratings.playerRatings') }}
		</h2>
		<RatingDistribution
			:counts="counts"
			:interactive="signedIn && eligible"
			:pending="pending"
			:selected="submitted ?? selected"
			@rate="rate"
		>
			<p v-if="signedIn && ready && !eligible" class="text-sm text-muted-foreground">
				{{ t('ratings.personalBestRequired') }}
			</p>
			<p v-if="error" role="alert" class="text-sm text-error">{{ t('ratings.saveError') }}</p>
		</RatingDistribution>
	</section>
</template>
