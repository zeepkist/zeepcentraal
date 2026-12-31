<script setup lang="ts">
import { launchYear } from './countdown'
import { decodeRecap } from './decode'

const props = defineProps<{ steamId?: string }>()
const route = useRoute()
const session = useSessionStore()
const { data, error, refresh } = await useFetch('/api/unsoaped', {
	query: { year: route.query.year, steamId: props.steamId },
})
const recap = computed(() => (data.value ? decodeRecap(data.value, props.steamId) : undefined))
const waiting = computed(
	() =>
		!props.steamId &&
		error.value?.statusCode === 404 &&
		(route.query.year === undefined || route.query.year === String(launchYear)),
)
if (import.meta.server && error.value) {
	useResponseHeader('cache-control').value = 'no-store'
	setResponseStatus(error.value.statusCode ?? 502)
}
useUnsoapedPreview(
	() => {
		const story = recap.value?.story
		return story
			? `${story.story === 'player' ? story.player.name : 'Zeepkist'} Unsoaped ${story.year}`
			: 'Zeepkist Unsoaped'
	},
	props.steamId
		? 'A year of chasing author times and losing the occasional wheel.'
		: 'Discover the Unsoaped award winners and explore a year of levels you built and raced',
)
</script>

<template>
	<UnsoapedStory v-if="recap" :story="recap.story" :tracks="recap.tracks" />
	<main
		v-else
		class="grid min-h-dvh place-content-center justify-items-center gap-6 px-4 py-10 text-center"
	>
		<UnsoapedCountdown v-if="waiting" @refresh="refresh()" />

		<template v-else>
			<h1
				class="max-w-3xl text-balance text-5xl font-black tracking-tighter text-[#e6ff55] sm:text-7xl"
			>
				{{
					error?.statusCode !== 404
						? 'We hit a bump!'
						: steamId
							? 'Room for one more on the grid!'
							: 'We skipped a lap!'
				}}
			</h1>
			<button
				type="button"
				v-if="error?.statusCode !== 404"
				class="underline"
				@click="refresh()"
			>
				Give it another go
			</button>
			<p v-else>
				{{
					steamId
						? "Couldn't find a recap for this player!"
						: 'We don’t have a community recap for that year.'
				}}
			</p>
			<NuxtLink
				class="rounded-full bg-[#e6ff55] px-6 py-3 font-black text-[#1b1322]"
				:to="{ path: '/unsoaped', query: steamId ? route.query : {} }"
			>
				{{ steamId ? 'See the community recap' : 'See the latest community recap' }}
			</NuxtLink>
		</template>

		<p class="max-w-lg">
			Want in on the next one?
			<NuxtLink class="font-bold text-[#ffc9db] underline" to="/wiki/setup-modkist"
				>Download Modkist</NuxtLink
			>, the Mod Manager for Zeepkist, then install GTR to submit your records online.
		</p>

		<NuxtLink
			v-if="session.resolved && !session.user && !waiting"
			class="rounded-full bg-[#ff9a54] px-6 py-3 font-black text-[#1b1322]"
			:to="{ path: '/unsoaped/me', query: route.query }"
			>Sign in to see your own recap</NuxtLink
		>
		<NuxtLink
			v-else-if="waiting"
			class="rounded-full bg-[#ff9a54] px-6 py-3 font-black text-[#1b1322]"
			:to="{ path: '/' }"
			>Return to ZeepCentraal</NuxtLink
		>
	</main>
</template>
