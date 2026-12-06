<script setup lang="ts">
import { formatMetric } from '#shared/unsoaped/format'
import { publicStoryPath, storyChapters, type UnsoapedStory } from '#shared/unsoaped/schema'

const props = defineProps<{ story: UnsoapedStory }>()
const chapters = computed(() => storyChapters(props.story))
const path = computed(() => publicStoryPath(props.story))
const firstChapter = computed(() => chapters.value[0]?.id)
const player = computed(() => props.story.story === 'player' ? props.story.player.name : undefined)
const summary = computed(() => chapters.value.at(-1)?.blocks.find((block) => block.type === 'summary'))
const lead = computed(() => {
	const firstBlock = chapters.value[0]?.blocks[0]
	const metric = firstBlock?.type === 'stats' ? firstBlock.metrics[0] : undefined
	return metric?.unit === 'count' && Number.isSafeInteger(metric.value) ? metric : undefined
})
const menu = useTemplateRef<HTMLDetailsElement>('chapters-menu')
const ready = shallowRef(false)
onMounted(() => { ready.value = true })
</script>

<template>
	<div class="unsoaped-story" :data-ready="ready || undefined">
		<a class="skip-story" href="#unsoaped-content">Skip to recap</a>
		<header class="story-nav">
			<NuxtLink class="nav-brand" to="/unsoaped" aria-label="Zeepkist Unsoaped community recap">
				<span aria-hidden="true" class="nav-mark">✦</span> Unsoaped
			</NuxtLink>
			<span class="sample-tag">Sample</span>
			<nav aria-label="Unsoaped navigation">
				<NuxtLink v-if="player" to="/unsoaped">Community recap</NuxtLink>
				<NuxtLink v-else to="/unsoaped/me">My recap</NuxtLink>
				<details ref="chapters-menu" class="chapter-menu">
					<summary>Chapters</summary>
					<ul>
						<li v-for="chapter in chapters" :key="chapter.id">
							<a :href="`#${chapter.id}`" @click="menu?.removeAttribute('open')">{{ chapter.title }}</a>
						</li>
					</ul>
				</details>
			</nav>
			<div class="reading-progress" aria-hidden="true" />
		</header>

		<main id="unsoaped-content" tabindex="-1">
			<section class="story-hero" :data-theme="player ? 'violet' : 'lime'">
				<div class="hero-grid">
					<div class="hero-copy">
						<p class="hero-label">ZeepCentraal <span /> {{ story.year }} · Sample data</p>
						<h1>
							<span>Zeepkist</span>
							<span>Unsoaped<span class="hero-period">.</span></span>
						</h1>
						<p v-if="player" class="hero-description">{{ player }}, your year in downhill racing.</p>
						<p v-else class="hero-description">A whole year of downhill racing.</p>
						<a v-if="firstChapter" class="begin-story" :href="`#${firstChapter}`">Relive {{ story.year }} <span aria-hidden="true">↓</span></a>
					</div>
					<div class="hero-graphic" aria-hidden="true">
						<div class="hero-badge"><span class="hero-number">{{ String(story.year).slice(-2) }}</span></div>
						<UnsoapedArt art="track" />
					</div>
				</div>
				<div class="hero-footer"><span>{{ player ? 'Player recap' : 'Community recap' }}</span><span class="hero-stripe" aria-hidden="true" /></div>
			</section>

			<section
				v-for="(chapter, index) in chapters"
				:id="chapter.id"
				:key="chapter.id"
				class="story-chapter"
				tabindex="-1"
				:data-theme="chapter.theme"
				:aria-labelledby="`${chapter.id}-heading`"
			>
				<div class="chapter-intro" :class="{ 'is-pinned': chapter.pinned }">
					<div class="chapter-frame">
						<div class="chapter-copy">
							<h2 :id="`${chapter.id}-heading`">{{ chapter.title }}</h2>
							<p>{{ chapter.intro }}</p>
							<div v-if="index === 0 && lead" class="chapter-lead" :style="{ '--counter-target': lead.value }">
								<span class="lead-value">{{ formatMetric(lead) }}</span>
								<span class="lead-animated" aria-hidden="true">
									<span class="lead-counter" />
									<span class="lead-rest">{{ formatMetric(lead) }}</span>
								</span>
								<span class="lead-label">{{ lead.label }}</span>
							</div>
						</div>
						<UnsoapedArt v-if="chapter.art !== 'none'" class="chapter-graphic" :art="chapter.art" />
					</div>
				</div>
				<div class="chapter-blocks">
					<UnsoapedBlock v-for="block in chapter.blocks" :key="block.id" :block="block" :year="story.year" :path="path" />
				</div>
			</section>
		</main>
		<footer class="story-footer" data-theme="ink">
			<div>
				<p>Zeepkist Unsoaped {{ story.year }}</p>
				<small>Fictional sample data.</small>
			</div>
			<div>
				<UnsoapedShare title="Zeepkist Unsoaped" :year="story.year" :path="path" :metrics="summary?.metrics ?? []" />
				<NuxtLink to="/">Back to ZeepCentraal</NuxtLink>
			</div>
		</footer>
	</div>
</template>

<style scoped>
@property --unsoaped-count {
	syntax: '<integer>';
	inherits: false;
	initial-value: 0;
}
.unsoaped-story {
	--rail: clamp(1.15rem, 6vw, 7rem);
	--nav-height: 3.75rem;
	--scene-bg: #17131d;
	--scene-fg: #fffaf0;
	--scene-accent: #d4ff50;
}
[data-theme='lime'] { --scene-bg: #e6ff55; --scene-fg: #1b1322; --scene-accent: #aab8ff; }
[data-theme='violet'] { --scene-bg: #331e73; --scene-fg: #fff7ec; --scene-accent: #e6ff55; }
[data-theme='ice'] { --scene-bg: #bfdfff; --scene-fg: #161d38; --scene-accent: #fff1be; }
[data-theme='orange'] { --scene-bg: #ff9a54; --scene-fg: #30152c; --scene-accent: #ffd3b8; }
[data-theme='pink'] { --scene-bg: #ffc9db; --scene-fg: #3a1832; --scene-accent: #edff80; }
[data-theme='ink'] { --scene-bg: #17131d; --scene-fg: #fff5e3; --scene-accent: #f5c66f; }
.skip-story { position: fixed; z-index: 20; top: .55rem; left: .55rem; padding: .7rem; background: #17131d; color: white; transform: translateY(-180%); }
.skip-story:focus { transform: none; }
.story-nav {
	position: sticky;
	z-index: 5;
	inset-block-start: 0;
	min-height: var(--nav-height);
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: .65rem;
	padding-inline: var(--rail);
	background: #17131d;
	color: #fffaf0;
	font-size: clamp(.72rem, 2.8vw, .9rem);
	font-weight: 780;
}
.story-nav nav { display: flex; align-items: center; gap: clamp(.7rem, 3vw, 2rem); }
.story-footer a:hover, .story-nav nav a:hover { text-decoration: underline; }
.nav-brand { display: flex; align-items: center; gap: .35rem; letter-spacing: -.025em; font-weight: 950; }
.sample-tag { margin-inline-end: auto; border: 1px solid currentColor; padding-inline: .33rem; font-size: .64rem; letter-spacing: .04em; }
.nav-mark { color: #e6ff55; font-size: 1.4rem; }
.chapter-menu summary { cursor: pointer; }
.chapter-menu ul { position: absolute; inset-block-start: 100%; inset-inline-end: var(--rail); min-width: min(17rem, 85vw); max-height: 75dvh; overflow-y: auto; padding: .5rem; border: 1px solid #fffaf0; background: #17131d; }
.chapter-menu a { display: block; padding: .5rem; }
.reading-progress { display: none; }
.story-hero, .story-chapter, .story-footer { color: var(--scene-fg); background: var(--scene-bg); }
.story-hero { position: relative; display: grid; align-content: space-between; min-height: calc(100svh - var(--nav-height)); isolation: isolate; overflow: clip; }
.hero-grid { position: relative; display: grid; align-items: center; min-height: calc(100svh - var(--nav-height) - 3.2rem); padding: clamp(2rem, 5vw, 6rem) var(--rail); }
.hero-copy { position: relative; z-index: 1; width: fit-content; }
.hero-label { display: flex; align-items: center; gap: .65rem; margin-bottom: clamp(1rem, 4vw, 3rem); font-size: clamp(.65rem, 1.65vw, .93rem); font-weight: 850; text-transform: uppercase; letter-spacing: .13em; }
.hero-label span { width: .43rem; height: .43rem; background: currentColor; transform: rotate(45deg); }
.hero-copy h1, .chapter-copy h2 { font-family: Impact, 'Arial Black', system-ui, sans-serif; font-weight: 950; text-transform: uppercase; letter-spacing: -.022em; }
.hero-copy h1 { font-size: clamp(3.55rem, 12.5vw, 13rem); line-height: .92; transform: rotate(-4deg); transform-origin: left center; }
.hero-copy h1 > span { display: block; }
.hero-period { color: var(--scene-fg); }
.hero-description { margin-top: clamp(1.8rem, 5vw, 4rem); font-weight: 750; font-size: clamp(1rem, 2.6vw, 1.52rem); }
.begin-story { display: inline-flex; gap: 1.6rem; text-decoration: none; align-items: center; margin-top: 1.25rem; padding: .65rem .95rem; color: var(--scene-bg); background: var(--scene-fg); font-weight: 870; }
.hero-graphic { position: absolute; width: min(56vw, 60rem); right: -3vw; bottom: 3%; color: var(--scene-fg); pointer-events: none; }
.hero-graphic svg { position: relative; z-index: 1; transform: rotate(-12deg); opacity: .76; }
.hero-badge { position: absolute; display: grid; place-items: center; inset: -23% 10% auto auto; width: 63%; aspect-ratio: 1; border-radius: 50%; border: .4rem solid var(--scene-fg); background: var(--scene-accent); transform: rotate(12deg); }
.hero-number { font-size: clamp(4rem, 17vw, 18rem); font-family: Impact, 'Arial Black', sans-serif; color: #1b1322; line-height: 1; letter-spacing: -.07em; }
.hero-footer { display: flex; justify-content: space-between; align-items: center; min-height: 3.2rem; gap: 1rem; padding-inline: var(--rail); background: var(--scene-fg); color: var(--scene-bg); text-transform: uppercase; font-weight: 850; font-size: .73rem; letter-spacing: .12em; }
.hero-stripe { width: min(26vw, 15rem); height: .69rem; transform: skewX(-25deg); background: repeating-linear-gradient(90deg, currentColor 0 6px, transparent 6px 12px); }
.story-chapter { scroll-margin-block-start: var(--nav-height); }
.chapter-intro { overflow: clip; }
.chapter-frame { position: relative; display: grid; align-items: center; min-height: 74svh; padding: clamp(2.4rem, 7vw, 8rem) var(--rail); isolation: isolate; }
.chapter-copy { position: relative; z-index: 1; width: min(100%, 53rem); }
.chapter-copy h2 { font-size: clamp(2.75rem, 8vw, 9.5rem); line-height: .93; word-spacing: .06em; text-wrap: balance; overflow-wrap: anywhere; }
.chapter-copy p { margin-top: 1.25rem; max-width: 33rem; font-size: clamp(1rem, 2.4vw, 1.55rem); font-weight: 680; text-wrap: balance; }
.chapter-graphic { position: absolute; z-index: 0; inset-inline-end: -4vw; width: min(60vw, 54rem); opacity: .37; }
.chapter-lead { display: flex; gap: .25rem .65rem; align-items: baseline; flex-wrap: wrap; margin-top: clamp(1rem, 3vw, 2rem); }
.lead-value, .lead-animated { font-size: clamp(2.4rem, 8vw, 7rem); font-weight: 940; letter-spacing: -.075em; line-height: 1; font-variant-numeric: tabular-nums; }
.lead-label { font-weight: 760; }
.lead-animated { display: none; }
.chapter-blocks { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .6rem; padding: 0 var(--rail) clamp(2rem, 8vw, 8rem); max-width: 112rem; margin-inline: auto; }
.story-footer { padding: clamp(1.35rem, 5vw, 4rem) var(--rail); display: flex; justify-content: space-between; flex-wrap: wrap; gap: 1.2rem; }
.story-footer p { font-size: 1.2rem; font-weight: 880; }
.story-footer a { display: inline-block; margin-top: .75rem; }
@media (max-width: 750px) {
	.hero-graphic { width: min(100%, 31rem); bottom: 4%; right: -17%; opacity: .52; }
	.hero-grid { align-items: start; padding-top: clamp(3rem, 13svh, 7rem); }
	.hero-copy h1 { font-size: clamp(2.7rem, 13.5vw, 6rem); }
	.chapter-blocks { grid-template-columns: minmax(0,1fr); }
	.chapter-graphic { width: min(78vw, 28rem); bottom: 0; }
	.chapter-frame { align-items: start; min-height: 65svh; }
}
@supports (animation-timeline: view()) {
	@media (prefers-reduced-motion: no-preference) {
		.reading-progress { display: block; position: absolute; inset: auto 0 0; height: .19rem; background: #e6ff55; transform-origin: left; animation: progress linear both; animation-timeline: scroll(root block); }
		.story-hero, .chapter-intro { view-timeline: --unsoaped-scene block; }
		.hero-graphic { animation: hero-drift linear both; animation-timeline: scroll(root block); animation-range: 0 100svh; }
		.chapter-copy, .chapter-graphic { animation: sweep linear both; animation-timeline: --unsoaped-scene; animation-range: entry 0% cover 42%; }
		.is-pinned { min-height: 122svh; overflow: clip; }
		.is-pinned .chapter-frame { position: sticky; inset-block-start: var(--nav-height); min-height: calc(100svh - var(--nav-height)); }
		.lead-value { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); overflow: hidden; white-space: nowrap; }
		.lead-animated { display: inline-grid; }
		.lead-counter, .lead-rest { grid-area: 1 / 1; animation-timeline: --unsoaped-scene; animation-range: entry 10% cover 43%; animation-fill-mode: both; }
		.lead-counter { animation-name: count-up; animation-timing-function: linear; counter-reset: lead var(--unsoaped-count); }
		.lead-counter::after { content: counter(lead); }
		.lead-rest { animation-name: show-final; animation-timing-function: step-end; }
	}
}
@keyframes progress { from { transform: scaleX(0); } to { transform: scaleX(1); } }
@keyframes hero-drift { to { transform: translate3d(-12%, 20%, 0) rotate(5deg); } }
@keyframes sweep { from { transform: translate3d(-7%, 17%, 0) rotate(-4deg); opacity: .55; } to { transform: none; } }
@keyframes count-up { 0% { --unsoaped-count: 0; opacity: 1; } 99% { opacity: 1; } 100% { --unsoaped-count: var(--counter-target); opacity: 0; } }
@keyframes show-final { from { opacity: 0; } to { opacity: 1; } }
</style>
