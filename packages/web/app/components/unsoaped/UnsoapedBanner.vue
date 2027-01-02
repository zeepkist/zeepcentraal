<script setup lang="ts">
import { useWindowScroll } from '@vueuse/core'

import { bannerState } from './banner'
import { launchYear } from './countdown'

const { y } = useWindowScroll()
const compact = computed(() => y.value > 0)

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
	<UBanner
		v-if="banner.label"
		to="/unsoaped"
		:title="`Zeepkist Unsoaped ${launchYear}`"
		:ui="{
			root: 'group sticky top-(--ui-header-height) z-40 bg-[#e6ff55] hover:bg-[#e6ff55]',
			container: [
				'h-auto px-4 sm:px-4 lg:px-4 motion-safe:transition-[padding]',
				compact ? 'py-0.5' : 'py-5',
			],
			left: 'lg:hidden',
			right: 'hidden',
			center: [
				'w-full flex-wrap justify-center sm:justify-between',
				compact ? 'gap-x-3 gap-y-1' : 'gap-x-8 gap-y-4',
			],
			title: [
				'unsoaped-banner-title whitespace-normal text-center font-black tracking-tighter text-[#1b1322] motion-safe:transition-[font-size,line-height]',
				compact ? 'text-base' : 'text-3xl sm:text-4xl',
			],
			actions: 'pointer-events-none',
		}"
	>
		<template #actions>
			<span
				class="flex items-center gap-2 rounded-full bg-[#1b1322] font-black text-[#fffaf0] group-hover:text-[#e6ff55] group-focus-within:text-[#e6ff55] motion-safe:transition-[font-size,padding]"
				:class="compact ? 'px-3 py-0.5 text-xs' : 'px-5 py-2'"
			>
				{{ banner.label }}
				<UIcon name="i-tabler-arrow-right" aria-hidden="true" />
			</span>
		</template>
	</UBanner>
</template>

<style>
/* Match DINish's narrower title while the web font loads. */
@font-face {
	font-family: 'Unsoaped fallback';
	src: local('Arial Bold'), local('Liberation Sans Bold'), local('Roboto Bold');
	font-weight: 900;
	size-adjust: 85%;
}

.unsoaped-banner-title {
	font-family: 'DINish', 'Unsoaped fallback', sans-serif;
}
</style>
