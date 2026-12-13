<script setup lang="ts">
import type { UnsoapedBlock } from './story-schema'

const props = defineProps<{ block: UnsoapedBlock; featured?: boolean }>()
const blockGallery = computed(() => props.block.type === 'ranking' && props.block.ranking[0]?.blockId !== undefined)
const card = computed(() => {
	const { block, featured } = props
	return !blockGallery.value && (block.type === 'ranking' || block.type === 'award' || (block.type === 'stats' && !featured))
})
</script>

<template>
	<article :id="block.id" class="story-block" :data-enter="card ? 'card' : undefined" tabindex="-1" :class="[`block-${block.type}`, { 'featured-block': featured, 'block-gallery': blockGallery }]" :data-concept="block.concept">
		<img v-if="featured && !block.awardGroup" data-enter="art" class="stat-art" src="/unsoaped/finish-block.png" loading="lazy" width="128" height="128" alt="" />
		<section v-if="block.id === 'a-mountain-of-medals'" class="medal-intro">
			<h3 data-enter="copy">Beat Author Time. What’s next?</h3>
			<p data-enter="copy">In 2026, ZeepCentraal added two new medals to Zeepkist.</p>
			<div data-enter="card">
				<img src="/assets/medals/MED_Expert.png" alt="" />
				<p><strong>Expert</strong>Go faster than the level creator’s validation run and hit Expert Time.</p>
			</div>
			<div data-enter="card" style="--delay: 60ms">
				<img src="/assets/medals/MED_Apex.png" alt="" />
				<p><strong>Apex</strong>Already earned Expert? Chase the fastest target on the level.</p>
			</div>
			<NuxtLink to="/wiki/zeepcentraal-gtr/medals">How medal times work</NuxtLink>
		</section>
		<h3 v-if="block.id !== 'a-mountain-of-medals'" data-enter="copy">{{ block.title }}</h3>
		<p v-if="block.description" class="block-description">{{ block.description }}</p>
		<UnsoapedMedalMountain v-if="block.type === 'chart' && block.id === 'a-mountain-of-medals'" :chart="block" />
		<UnsoapedChart v-else-if="block.type === 'chart'" :chart="block" />
		<UnsoapedPreview v-else-if="block.type === 'preview'" :preview="block" />
		<template v-else-if="block.type === 'award' || block.type === 'ranking'">
			<p v-if="block.type === 'award'" class="award-criteria">{{ block.criteria }}</p>
			<UnsoapedMetrics v-if="block.type === 'ranking' && block.metrics" :metrics="block.metrics" />
			<UnsoapedBlockRanking v-if="blockGallery" :rows="block.ranking" :label="block.title" />
			<UnsoapedRanking v-else :label="`${block.title} rankings`" :rows="block.ranking" :award="block.type === 'award'" />
		</template>
		<UnsoapedMetrics v-else-if="block.id === 'your-global-ranking'" :metrics="block.metrics" progress />
		<UnsoapedMetrics v-else :standing="!!block.awardGroup" :featured="featured" :metrics="block.metrics" :medals="block.id === 'adventure-awaits'" />

	</article>
</template>

<style scoped>
.medal-intro { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2rem; align-content: center; min-height: 85svh; padding-block: 3rem; width: 100%; max-width: 65rem; margin-inline: auto; font-size: clamp(1rem,1.6vw,1.4rem); }
@media (max-width: 44rem) {
	.medal-intro { grid-template-columns: minmax(0, 1fr); }
}
.medal-intro > :is(h3,p,a) { grid-column: 1/-1; text-align: center; text-wrap: balance; }
.story-block .medal-intro h3 { font-size: clamp(2.3rem,5vw,5rem); }
.medal-intro div { display: flex; flex-direction: column; text-align: center; text-wrap: balance; align-items: center; gap: 1rem; border-top: 2px solid; padding-top: 1rem; }
.medal-intro img { width: clamp(4rem,9vw,8rem); }
.medal-intro strong { display: block; font-size: 1.6em; }
.medal-intro a { text-decoration: underline; text-underline-offset: .2em; }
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
#award-winning-tracks { grid-column: 1 / -1; }
#award-winning-tracks :deep(.metric-grid) { grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); }
#award-winning-tracks :deep(.metric-grid > div) { grid-area: auto; align-self: start; }
#every-millisecond-matters:has(+ #your-most-valuable-personal-bests) { grid-column: 1; }
.block-chart, .block-comparison, .block-preview, .featured-block, .block-gallery, #your-global-ranking, #your-world-record-collection, #adventure-awaits { grid-column: 1 / -1; }
#your-world-record-collection :deep(.metric-grid) { grid-template-columns: repeat(4, minmax(0, 1fr)); }
#your-world-record-collection :deep(dd) { font-size: clamp(2rem, 5vw, 5rem); }
@media (max-width: 620px) {
	#your-world-record-collection :deep(.metric-grid) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
.stat-art { align-self: center; width: clamp(4rem, 9svh, 7rem); rotate: -12deg; }
.featured-block {
	padding-block: clamp(1rem, 5vw, 3rem);
	border-block: .2rem solid currentColor;
}
.featured-block h3 { font-size: clamp(1.8rem, 4vw, 3.25rem); }
.block-comparison { padding-inline-start: clamp(.85rem, 3vw, 2.5rem); border-inline-start: .35rem solid currentColor; border-block-start: 0; }
.block-award { --scene-fg: #fff5e3; --scene-bg: #17131d; color: var(--scene-fg); background: var(--scene-bg); }
.block-award h3 { font-size: clamp(1.4rem, 2.8vw, 2.4rem); color: #f5c66f; }

</style>
