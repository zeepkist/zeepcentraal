<script setup lang="ts">
import type { UnsoapedBlock } from './story-schema'

defineProps<{ block: UnsoapedBlock; featured?: boolean }>()
</script>

<template>
	<article :id="block.id" class="story-block" tabindex="-1" :class="[`block-${block.type}`, { 'featured-block': featured }]" :data-concept="block.concept">
		<h3>{{ block.title }}</h3>
		<p v-if="block.description" class="block-description">{{ block.description }}</p>
		<UnsoapedMedalMountain v-if="block.type === 'chart' && block.id === 'a-mountain-of-medals'" :chart="block" />
		<UnsoapedChart v-else-if="block.type === 'chart'" :chart="block" />
		<UnsoapedPreview v-else-if="block.type === 'preview'" :preview="block" />
		<template v-else-if="block.type === 'award' || block.type === 'ranking'">
			<p v-if="block.type === 'award'" class="award-criteria">{{ block.criteria }}</p>
			<UnsoapedMetrics v-if="block.type === 'ranking' && block.metrics" :metrics="block.metrics" />
			<UnsoapedRanking :label="`${block.title} rankings`" :rows="block.ranking" :award="block.type === 'award'" />
		</template>
		<UnsoapedMetrics v-else :metrics="block.metrics" :medals="block.id === 'adventure-awaits'" />

	</article>
</template>

<style scoped>
.story-block {
	display: flex;
	flex-direction: column;
	align-items: stretch;
	gap: .85rem;
	min-width: 0;
	padding-block: 1rem;
	border-block-start: 1px solid color-mix(in srgb,currentColor 34%,transparent);
	scroll-margin-block-start: 5.5rem;
}
.story-block h3 { font-weight: 820; font-size: clamp(1.35rem, 2.7vw, 2.2rem); line-height: 1.1; overflow-wrap: anywhere; }
.story-block:target { outline: 3px solid currentColor; outline-offset: .4rem; }
.block-description, .award-criteria { font-size: .95rem; }
.block-chart, .block-summary, .block-comparison, .block-preview, .featured-block, #big-and-small, #adventure-awaits { grid-column: 1 / -1; }
.featured-block {
	padding-block: clamp(1rem, 5vw, 3rem);
	border-block: .2rem solid currentColor;
}
.featured-block h3 { font-size: clamp(1.8rem, 4vw, 3.25rem); }
.block-summary { padding: clamp(1.6rem, 6vw, 5rem); --scene-fg: #e6ff55; --scene-bg: #17131d; background: var(--scene-bg); color: var(--scene-fg); }
.block-summary h3 { font-size: clamp(2rem, 6vw, 5rem); }
.block-comparison { padding-inline-start: clamp(.85rem, 3vw, 2.5rem); border-inline-start: .35rem solid currentColor; border-block-start: 0; }
.block-award { --scene-fg: #fff5e3; --scene-bg: #17131d; color: var(--scene-fg); background: var(--scene-bg); }
.block-award h3 { font-size: clamp(1.4rem, 2.8vw, 2.4rem); color: #f5c66f; }

@supports (animation-timeline: view()) {
	@media (prefers-reduced-motion: no-preference) {
		.story-block h3 {
			animation: heading-arrive linear both;
			animation-timeline: view();
			animation-range: cover 5% cover 38%;
		}
		.story-block:focus-within h3, .story-block:target h3 { animation: none; }
	}
}
@keyframes heading-arrive {
	from { transform: translate3d(0, .6rem, 0); opacity: .7; }
	to { transform: none; opacity: 1; }
}
</style>
