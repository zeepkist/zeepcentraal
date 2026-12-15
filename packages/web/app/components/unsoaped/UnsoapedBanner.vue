<script setup lang="ts">
import { bannerState } from './banner'
import { launchYear } from './countdown'

const banner = useState('unsoaped-banner', () => bannerState(Date.now()))
let timer: ReturnType<typeof setTimeout>

function update() {
	const now = Date.now()
	banner.value = bannerState(now)
	const { next } = banner.value
	// Browser timers accept at most a signed 32-bit delay.
	if (next !== null) timer = setTimeout(update, Math.min(next - now, 2_147_483_647))
}

onMounted(update)
onUnmounted(() => clearTimeout(timer))
</script>

<template>
	<NuxtLink
		v-if="banner.label"
		to="/unsoaped"
		class="group sticky top-(--ui-header-height) z-40 -mx-4 -mt-5 mb-5 block bg-[#e6ff55] px-4 py-5 text-[#1b1322] focus-visible:-outline-offset-4"
	>
		<PageContainer class="flex flex-wrap items-center justify-center gap-x-8 gap-y-4 text-center sm:justify-between">
			<span class="banner-title text-3xl font-black tracking-tighter sm:text-4xl">
				Zeepkist Unsoaped {{ launchYear }}
			</span>
			<span class="banner-action flex items-center gap-2 rounded-full px-5 py-2 font-black">
				{{ banner.label }}
				<UIcon name="i-tabler-arrow-right" aria-hidden="true" />
			</span>
		</PageContainer>
	</NuxtLink>
</template>

<style scoped>
.banner-title {
	color: #1b1322;
}
.banner-action {
	background-color: #1b1322;
	color: #fffaf0;
}
.group:is(:hover, :focus-visible) .banner-action {
	color: #e6ff55;
}
</style>
