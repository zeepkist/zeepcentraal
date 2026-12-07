<script setup lang="ts">
import { mostPlayedCreation } from './featured-tracks'
import { formatMetric } from './format'
import { storyChapters, type UnsoapedStory } from './story-schema'

const props = defineProps<{ story: UnsoapedStory }>()
const through = computed(() => formatMetric({ label: '', unit: 'date', value: props.story.through }))
const chapterBackdrops: Readonly<Partial<Record<string, 'racing' | 'building' | 'awards'>>> = {
	racing: 'racing',
	building: 'building',
	'racing-awards': 'awards',
	events: 'awards',
	awards: 'awards',
}
const wallChapters = new Set(['racing-awards', 'events', 'awards'])
const chapters = computed(() =>
	storyChapters(props.story).map((chapter) => ({
		...chapter,
		backdrop: chapterBackdrops[chapter.id],
		texture: wallChapters.has(chapter.id) ? 'wall' : undefined,
	})),
)
const firstChapter = computed(() => chapters.value[0]?.id)
const player = computed(() => props.story.story === 'player' ? props.story.player.name : undefined)
const lead = computed(() => {
	const firstBlock = chapters.value[0]?.blocks[0]
	const metric = firstBlock?.type === 'stats' ? firstBlock.metrics[0] : undefined
	return metric?.unit === 'count' && Number.isSafeInteger(metric.value) ? metric : undefined
})
const menu = useTemplateRef<HTMLDetailsElement>('chapters-menu')
const ready = shallowRef(false)
const countFormat = new Intl.NumberFormat('en-GB')
const counter = useTemplateRef<HTMLElement[]>('lead-counter')
let frame = 0
let resize: ResizeObserver | undefined
function updateCount() {
	frame = 0
	const element = counter.value?.[0]
	if (!element?.getClientRects().length) return
	const count = Number(getComputedStyle(element).getPropertyValue('--unsoaped-count'))
	element.textContent = countFormat.format(count)
}
function queueCount() {
	if (!frame) frame = requestAnimationFrame(updateCount)
}
onMounted(() => {
	ready.value = true
	if (!CSS.supports('animation-timeline: view()')) return
	window.addEventListener('scroll', queueCount, { passive: true })
	resize = new ResizeObserver(queueCount)
	resize.observe(document.documentElement)
	queueCount()
})
onBeforeUnmount(() => {
	window.removeEventListener('scroll', queueCount)
	resize?.disconnect()
	cancelAnimationFrame(frame)
})
</script>

<template>
	<div class="unsoaped-story" :data-ready="ready || undefined">
		<a class="skip-story" href="#unsoaped-content">Skip to recap</a>
		<header class="story-nav">
			<NuxtLink class="nav-brand" to="/unsoaped" aria-label="Zeepkist Unsoaped community recap">
				<UIcon name="i-tabler-flag-check" class="nav-mark" aria-hidden="true" /> Unsoaped
			</NuxtLink>
			<span class="sample-tag">Snapshot</span>
			<nav aria-label="Unsoaped navigation">
				<NuxtLink v-if="player" to="/unsoaped">Community recap</NuxtLink>
				<NuxtLink v-else to="/unsoaped/me">Player recap</NuxtLink>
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
						<p class="hero-label">ZeepCentraal <span /> {{ story.year }} · Through {{ through }}</p>
						<h1>
							<span>
								<NuxtLink v-if="story.story === 'player'" :to="`/user/${story.player.steamId}`">{{ story.player.name }}</NuxtLink>
								<template v-else>Zeepkist</template>
							</span>
							<span>Unsoaped<span class="hero-period">.</span></span>
						</h1>
						<p v-if="player" class="hero-description">{{ player }}’s year in downhill racing.</p>
						<p v-else class="hero-description">Downhill racing in {{ story.year }}.</p>
						<a v-if="firstChapter" class="begin-story" :href="`#${firstChapter}`">Relive {{ story.year }} <UIcon name="i-tabler-arrow-down" aria-hidden="true" /></a>
					</div>
					<UnsoapedArt class="hero-graphic" art="track" photo eager :alternate="Boolean(player)" />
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
				:data-texture="chapter.texture"
				:aria-labelledby="`${chapter.id}-heading`"
			>
				<div class="chapter-intro" :class="{ 'is-pinned': chapter.pinned }">
					<div class="chapter-frame" :class="{ 'backdrop-frame': chapter.art === 'medals' || chapter.backdrop }">
						<UnsoapedMedalBackdrop v-if="chapter.art === 'medals'" />
						<UnsoapedChapterBackdrop v-else-if="chapter.backdrop" :scene="chapter.backdrop" />
						<div class="chapter-copy">
							<h2 :id="`${chapter.id}-heading`">{{ chapter.title }}</h2>
							<p>{{ chapter.intro }}</p>
							<div v-if="index === 0 && lead" class="chapter-lead" :style="{ '--counter-target': lead.value }">
								<span class="lead-value">{{ formatMetric(lead) }}</span>
								<span class="lead-animated" aria-hidden="true">
									<span ref="lead-counter" class="lead-counter">0</span>
									<span class="lead-rest">{{ formatMetric(lead) }}</span>
								</span>
								<span class="lead-label">{{ lead.label }}</span>
							</div>
						</div>
						<UnsoapedArt
							v-if="chapter.art !== 'none' && chapter.art !== 'medals' && !chapter.backdrop"
							class="chapter-graphic"
							:art="chapter.art"
							:photo="chapter.art === 'track' && chapter.id !== 'racing' && chapter.id !== 'recap'"
							:alternate="Boolean(player)"
							:track="player && chapter.id === 'creations' ? mostPlayedCreation : undefined"
						/>
					</div>
				</div>
				<div class="chapter-blocks" :class="{ 'award-spread': chapter.blocks.every(({ type }) => type === 'award') }">
					<UnsoapedBlock v-for="block in chapter.blocks" :key="block.id" :block="block" :featured="block === chapter.blocks[0] && block.type === 'stats'" />
				</div>
			</section>
		</main>
		<footer class="story-footer" data-theme="ink">
			<div>
				<p>{{ player ?? 'Zeepkist' }} Unsoaped {{ story.year }}</p>
				<small>Snapshot through {{ through }} UTC. Racing totals use ghost checks marked pass or uncertain. Telemetry uses runs with available measurements.</small>
			</div>
			<div>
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
.hero-grid { position: relative; display: grid; align-items: center; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: clamp(1.5rem,5vw,7rem); min-height: calc(100svh - var(--nav-height) - 3.2rem); padding: clamp(2rem, 5vw, 6rem) var(--rail); }
.hero-copy { position: relative; z-index: 1; }
.hero-label { display: flex; flex-wrap: wrap; align-items: center; gap: .55rem; margin-bottom: clamp(1rem, 3vw, 2rem); font-size: .9rem; font-weight: 750; text-transform: uppercase; letter-spacing: .075em; }
.hero-label span { width: .43rem; height: .43rem; background: currentColor; transform: rotate(45deg); }
.hero-copy h1, .chapter-copy h2 { font-family: var(--font-sans); font-weight: 900; line-height: .96; letter-spacing: 0; overflow-wrap: anywhere; }
.hero-copy h1 { font-size: clamp(3.2rem, 7.3vw, 9.5rem); }
.hero-copy h1 > span { display: block; }
.hero-period { color: inherit; }
.hero-description { margin-top: clamp(1.2rem, 3vw, 2.8rem); font-weight: 650; font-size: clamp(1.1rem, 2.5vw, 1.65rem); }
.begin-story { display: inline-flex; gap: 1.2rem; text-decoration: none; align-items: center; margin-top: 1.25rem; padding: .65rem .95rem; color: var(--scene-bg); background: var(--scene-fg); font-weight: 850; }
.hero-graphic { width: 100%; transform: rotate(2deg); transform-origin: center; }
.hero-footer { display: flex; justify-content: space-between; align-items: center; min-height: 3.2rem; gap: 1rem; padding-inline: var(--rail); background: var(--scene-fg); color: var(--scene-bg); text-transform: uppercase; font-weight: 850; font-size: .73rem; letter-spacing: .12em; }
.hero-stripe { width: min(26vw, 15rem); height: .69rem; transform: skewX(-25deg); background: repeating-linear-gradient(90deg, currentColor 0 6px, transparent 6px 12px); }
.story-chapter { scroll-margin-block-start: var(--nav-height); }
[data-texture='wall'] {
	--texture-wash: color-mix(in srgb, var(--scene-bg) 93%, transparent);
	background-image: linear-gradient(var(--texture-wash), var(--texture-wash)), url('/unsoaped/found-footage-wall.png');
	background-size: auto, 19rem;
}
.chapter-intro { overflow: clip; }
.chapter-frame { position: relative; display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, .8fr); gap: clamp(1rem,5vw,5rem); align-items: center; min-height: 43svh; padding: clamp(2.4rem, 7vw, 7rem) var(--rail); isolation: isolate; }
.backdrop-frame { grid-template-columns: minmax(0, 1fr); min-height: clamp(26rem, 57svh, 47rem); }
.chapter-copy { position: relative; }
.backdrop-frame .chapter-copy { max-width: min(39rem, 49%); }
.chapter-copy h2 { font-size: clamp(2.9rem, 6.5vw, 7.6rem); text-wrap: balance; }
.chapter-copy p { margin-top: 1rem; max-width: 36rem; font-size: clamp(1.06rem, 2.25vw, 1.48rem); font-weight: 650; text-wrap: pretty; }
.chapter-graphic { position: relative; width: min(100%, 33rem); justify-self: center; }
.chapter-lead { display: flex; gap: .25rem .65rem; align-items: baseline; flex-wrap: wrap; margin-top: clamp(1rem, 3vw, 2rem); }
.lead-value, .lead-animated { font-size: clamp(2.4rem, 8vw, 7rem); font-weight: 940; letter-spacing: 0; line-height: 1; font-variant-numeric: tabular-nums; }
.lead-label { font-weight: 760; }
.lead-animated { display: none; }
.chapter-blocks { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(1.5rem,4vw,4rem) clamp(1.5rem,5vw,6rem); padding: 0 var(--rail) clamp(2rem, 8vw, 8rem); max-width: 112rem; margin-inline: auto; }
.award-spread { background: #17131d; color: #fff5e3; --scene-bg: #17131d; --scene-fg: #fff5e3; --scene-accent: #f5c66f; padding-block-start: clamp(1.5rem,5vw,4rem); }
.story-footer { padding: clamp(1.35rem, 5vw, 4rem) var(--rail); display: flex; justify-content: space-between; flex-wrap: wrap; gap: 1.2rem; }
.story-footer p { font-size: 1.2rem; font-weight: 880; }
.story-footer a { display: inline-block; margin-top: .75rem; }
@media (max-width: 750px) {
	.hero-grid { grid-template-columns: minmax(0,1fr); align-content: center; }
	.hero-copy h1 { font-size: clamp(3.35rem, 13vw, 6rem); }
	.hero-graphic { width: min(100%, 34rem); justify-self: center; transform: none; }
	.chapter-blocks { grid-template-columns: minmax(0,1fr); }
	.chapter-frame { grid-template-columns: minmax(0,1fr); align-content: center; }
	.backdrop-frame { min-height: 0; padding-block-start: min(37svh, 19rem); }
	.backdrop-frame .chapter-copy { max-width: 36rem; }
	.chapter-graphic { width: min(100%, 19rem); justify-self: start; }
}
@supports (animation-timeline: view()) {
	@media (prefers-reduced-motion: no-preference) {
		.reading-progress { display: block; position: absolute; inset: auto 0 0; height: .19rem; background: #e6ff55; transform-origin: left; animation: progress linear both; animation-timeline: scroll(root block); }
		.story-hero, .chapter-intro { view-timeline: --unsoaped-scene block; }
		.hero-graphic { animation: hero-drift linear both; animation-timeline: scroll(root block); animation-range: 0 100svh; }
		.chapter-frame:not(.backdrop-frame) > .chapter-copy, .chapter-graphic { animation: sweep linear both; animation-timeline: --unsoaped-scene; animation-range: entry 0% cover 42%; }
		.is-pinned { min-height: 111svh; overflow: clip; }
		.is-pinned .chapter-frame { position: sticky; inset-block-start: var(--nav-height); min-height: calc(100svh - var(--nav-height)); }
		.lead-value { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); overflow: hidden; white-space: nowrap; }
		.lead-animated { display: inline-grid; }
		.lead-counter, .lead-rest { grid-area: 1 / 1; animation-timeline: --unsoaped-scene; animation-range: entry 10% cover 43%; animation-fill-mode: both; }
		.lead-counter { animation-name: count-up; animation-timing-function: linear; }
		.lead-rest { animation-name: show-final; animation-timing-function: step-end; }
	}
}
@keyframes progress { from { transform: scaleX(0); } to { transform: scaleX(1); } }
@keyframes hero-drift { to { transform: translate3d(-4%, 9%, 0) rotate(-3deg); } }
@keyframes sweep { from { transform: translate3d(0, 12%, 0); opacity: .72; } to { transform: none; } }
@keyframes count-up { 0% { --unsoaped-count: 0; opacity: 1; } 99% { opacity: 1; } 100% { --unsoaped-count: var(--counter-target); opacity: 0; } }
@keyframes show-final { from { opacity: 0; } to { opacity: 1; } }
</style>
