<script setup lang="ts">
import { useSubscription } from '@urql/vue'
import { Zc_UnsoapedLiveDocument } from '@zeepkist/graphql/generated'

import { countdown, launchTime, launchYear } from './countdown'

const emit = defineEmits<{ refresh: [] }>()
const now = useState('unsoaped-clock', () => Date.now())
const parts = computed(() => countdown(now.value))
const mounted = ref(false)
onMounted(() => {
	now.value = Date.now()
	mounted.value = true
})
watchEffect((cleanup) => {
	if (!mounted.value || now.value >= launchTime) return
	const timer = setTimeout(() => {
		now.value = Date.now()
	}, 1000)
	cleanup(() => clearTimeout(timer))
})
const pageVisible = usePageVisibility()
const live = useSubscription({
	query: Zc_UnsoapedLiveDocument,
	variables: { year: launchYear },
	pause: computed(() => !mounted.value || !pageVisible.value || now.value < launchTime),
})
watch(live.data, (result) => {
	if (result?.unsoapedRecap != null) emit('refresh')
})
</script>

<template>
	<h1 class="text-4xl font-black tracking-tight sm:text-6xl">
		{{ now < launchTime ? 'Unsoaping your Zeepkist in…' : 'Prepare to be Unsoaped' }}
	</h1>
	<div
		role="timer"
		class="flex font-black tabular-nums leading-none text-[#e6ff55]"
		:style="{ fontSize: parts.length === 4 ? '12vw' : parts.length === 3 ? '16vw' : '24vw' }"
	>
		<template v-for="(part, index) in parts" :key="index">
			<span v-if="index" aria-hidden="true">:</span>
			<span>
				<span class="flex justify-center tabular-nums">
					<span
						v-for="(digit, position) in part"
						:key="position"
						class="w-[1ch] shrink-0 text-center"
						>{{ digit }}</span
					>
				</span>
				<small class="block text-base uppercase tracking-widest text-[#fffaf0]">{{
					['Days', 'Hours', 'Min', 'Sec'][4 - parts.length + index]
				}}</small>
			</span>
		</template>
	</div>
	<button type="button" v-if="live.error.value" class="underline" @click="emit('refresh')">
		Lost the live connection. Check again
	</button>
	<p v-else-if="now > launchTime">
		Still counting the missing wheels. The community recap will appear here automatically!
	</p>
</template>
