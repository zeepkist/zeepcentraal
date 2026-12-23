<script setup lang="ts">
import { launchYear } from './countdown'

const route = useRoute()
const { t } = useAppI18n()
const year = computed(() => route.query.year ?? launchYear)
const { login } = useAccountActions()
</script>

<template>
	<main class="grid min-h-dvh place-content-center justify-items-center gap-6 p-6 text-center">
		<h1 class="max-w-3xl text-6xl font-black tracking-tighter text-[#e6ff55] sm:text-8xl">
			How did you zeep?
		</h1>
		<p class="text-xl">Sign in for your personal {{ year }} recap. Brakes optional.</p>
		<div class="flex flex-wrap justify-center gap-3">
			<button type="button" class="provider bg-[#e6ff55]" @click="login('steam')">
				<TablerIcon name="brand-steam" class="size-6" /> {{ t('auth.steam') }}
			</button>
			<button type="button" class="provider bg-[#aab8ff]" @click="login('discord')">
				<TablerIcon name="brand-discord" class="size-6" /> {{ t('auth.discord') }}
			</button>
		</div>
		<p class="max-w-sm text-sm">
			Discord sign in requires linking your ZeepCentraal account first.<br />Sign in with
			Steam, then connect your Discord
			<NuxtLink class="font-bold text-[#ffc9db] underline" to="/settings/discord"
				>in the settings</NuxtLink
			>.
		</p>

		<NuxtLink
			class="rounded-full bg-[#ff9a54] px-6 py-3 font-black text-[#1b1322]"
			:to="{ path: '/unsoaped', query: route.query }"
			>See the community recap</NuxtLink
		>
	</main>
</template>

<style scoped>
.provider {
	display: flex;
	align-items: center;
	gap: 0.6rem;
	padding: 1rem 1.5rem;
	border-radius: 999px;
	color: #1b1322;
	font-weight: 900;
	cursor: pointer;
}
.provider:hover {
	background: #fffaf0;
}
.provider:focus-visible {
	outline-color: #fffaf0;
}
</style>
