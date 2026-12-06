<script setup lang="ts">
import type { UnsoapedChapter } from '#shared/unsoaped/schema'

defineProps<{ art: UnsoapedChapter['art'] }>()
</script>

<template>
	<svg v-if="art !== 'none'" class="scene-art" viewBox="0 0 640 440" fill="none" aria-hidden="true">
		<g v-if="art === 'track'">
			<path class="track-shadow" d="M-25 371C134 460 169 311 111 244S117 88 209 128 285 311 396 264 352 54 476 63 537 177 679 68" />
			<path class="track-line" pathLength="1" d="M-25 371C134 460 169 311 111 244S117 88 209 128 285 311 396 264 352 54 476 63 537 177 679 68" />
			<path class="track-dashes" d="M-25 371C134 460 169 311 111 244S117 88 209 128 285 311 396 264 352 54 476 63 537 177 679 68" />
			<path fill="currentColor" d="m370 298 30-45 16 11-27 46z" />
			<path fill="var(--scene-accent)" d="m377 292 21-33 10 7-20 33z" />
		</g>
		<g v-else-if="art === 'speed'" class="art-sweep" stroke="currentColor">
			<path d="M138 342a211 211 0 1 1 366 0" stroke-width="46" opacity=".19" />
			<path d="M474 120a211 211 0 0 1 30 222" stroke-width="46" />
			<path d="M138 342a211 211 0 1 1 366 0" stroke-width="25" stroke-dasharray="3 24" />
			<path d="m321 238 174-92-149 128z" fill="currentColor" stroke="none" />
			<circle cx="322" cy="252" r="32" fill="var(--scene-bg)" stroke-width="9" />
		</g>
		<g v-else-if="art === 'medals'" class="art-sweep">
			<path d="m206 14 112 176L421 14M305 14l86 128M415 14l-92 145" stroke="currentColor" stroke-width="26" />
			<circle cx="322" cy="265" r="120" fill="var(--scene-accent)" stroke="currentColor" stroke-width="12" />
			<circle cx="322" cy="265" r="94" stroke="currentColor" stroke-width="3" stroke-dasharray="5 8" />
			<path d="m322 193 21 50 53 5-40 36 12 53-46-27-46 27 12-53-40-36 53-5z" fill="currentColor" />
		</g>
		<g v-else-if="art === 'blocks'">
			<g v-for="(offset, index) in [[-122, 49], [122, 49], [0, 110], [0, -42]]" :key="index" :transform="`translate(${offset[0]} ${offset[1]})`">
				<g class="art-block" :style="{ '--offset': `${(index - 2) * 55}px` }" stroke="var(--scene-bg)" stroke-width="4">
					<path d="m320 84 120 59-120 60-120-60z" fill="var(--scene-accent)" />
					<path d="m200 143 120 60v115l-120-61z" fill="currentColor" />
					<path d="m320 203 120-60v114l-120 61z" fill="currentColor" opacity=".62" />
				</g>
			</g>
		</g>
		<g v-else class="art-sweep">
			<path d="M115 362V264h125v98m15 0V194h130v168m15 0v-72h125v72" stroke="currentColor" stroke-width="14" />
			<path d="M258 39h124v50c0 52-28 68-62 68s-62-16-62-68zm0 12h-42v23c0 38 21 48 52 48m114-71h42v23c0 38-21 48-52 48m-52 35v25m-41 0h82" stroke="currentColor" stroke-width="12" />
			<path d="m320 54 10 22 23 3-17 16 4 24-20-12-20 12 4-24-17-16 23-3z" fill="var(--scene-accent)" />
		</g>
	</svg>
</template>

<style scoped>
.scene-art { width: 100%; max-height: 65svh; overflow: visible; }
.track-shadow { stroke: currentColor; stroke-width: 46; opacity: .16; }
.track-line { stroke: currentColor; stroke-width: 29; }
.track-dashes { stroke: var(--scene-bg); stroke-width: 3; stroke-dasharray: 11 13; }
@supports (animation-timeline: view()) {
	@media (prefers-reduced-motion: no-preference) {
		.track-line {
			stroke-dasharray: 1;
			animation: track-draw linear both;
			animation-timeline: --unsoaped-scene;
			animation-range: entry 5% cover 48%;
		}
		.art-sweep, .art-block {
			animation: art-assemble linear both;
			animation-timeline: --unsoaped-scene;
			animation-range: entry 5% cover 49%;
			transform-origin: center;
			transform-box: fill-box;
		}
	}
}
@keyframes track-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes art-assemble {
	from { transform: translate(var(--offset, 0), 22%) rotate(-12deg) scale(.8); opacity: .2; }
	to { transform: none; opacity: 1; }
}
</style>
