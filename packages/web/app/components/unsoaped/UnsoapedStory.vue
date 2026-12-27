<script setup lang="ts">
import type { FeaturedTrack } from './featured-tracks'
import { formatMetric } from './format'
import { storyScenes } from './story-scenes'
import { storyChapters, type UnsoapedStory } from './story-schema'
import { useUnsoapedMotion } from './useUnsoapedMotion'

const props = defineProps<{ story: UnsoapedStory; tracks?: FeaturedTrack[] }>()
provide('unsoapedTracks', props.tracks ?? [])
provide('unsoapedYear', props.story.year)
provide('unsoapedPlayer', props.story.story === 'player')

function photo(id?: string) {
	for (const chapter of chapters.value) {
		for (const block of chapter.blocks) {
			if (block.type !== 'preview' || (id && block.id !== id)) continue
			const item = block.items.find((item) => item.to && item.image)
			if (item?.to && item.image) return { name: item.title, image: item.image, to: item.to }
		}
	}
}
const cover = computed(() => photo())
const mostPlayedCreation = computed(() => photo('your-fan-favourite'))
const through = computed(() =>
	formatMetric({ label: '', unit: 'date', value: props.story.through }),
)
const chapterBackdrops: Readonly<
	Partial<Record<string, 'racing' | 'building' | 'competitions' | 'awards'>>
> = {
	racing: 'racing',
	building: 'building',
	competitions: 'competitions',
	'racing-awards': 'awards',
	events: 'awards',
	awards: 'awards',
}
const wallChapters = new Set(['racing-awards', 'events', 'awards'])
const chapters = computed(() =>
	storyChapters(props.story).map((chapter) => ({
		...chapter,
		scenes: storyScenes(props.story.story, chapter),
		backdrop:
			props.story.story === 'community' && chapter.id === 'telemetry'
				? ('cosmetics' as const)
				: chapterBackdrops[chapter.id],
		texture: wallChapters.has(chapter.id) ? 'wall' : undefined,
	})),
)
const firstChapter = computed(() => chapters.value[0]?.id)
const player = computed(() =>
	props.story.story === 'player' ? props.story.player.name : undefined,
)
const menu = useTemplateRef<HTMLDetailsElement>('chapters-menu')
const root = useTemplateRef<HTMLElement>('story-root')
const { ready, reduced, toggle } = useUnsoapedMotion(root)

const chaptersUnlocked = shallowRef(false)
onMounted(() => {
	const element = root.value
	const footer = element?.querySelector('.story-footer')
	if (!element || !footer) return
	const key = `unsoaped-${props.story.year}-${props.story.story}-complete`
	try {
		chaptersUnlocked.value = localStorage.getItem(key) === 'true'
	} catch {
		// Completion still works for this visit without storage.
	}
	if (chaptersUnlocked.value) return

	const unseen = new Set(element.querySelectorAll('.story-chapter'))
	let atEnd = false
	const observer = new IntersectionObserver((entries) => {
		for (const entry of entries) {
			if (entry.target === footer) atEnd = entry.isIntersecting
			else if (entry.isIntersecting) unseen.delete(entry.target)
		}
		if (!atEnd || unseen.size) return
		observer.disconnect()
		chaptersUnlocked.value = true
		try {
			localStorage.setItem(key, 'true')
		} catch {
			// Storage may be disabled.
		}
	})
	for (const chapter of unseen) observer.observe(chapter)
	observer.observe(footer)
	onBeforeUnmount(() => observer.disconnect())
})
</script>

<template>
	<div ref="story-root" class="unsoaped-story" :data-ready="ready || undefined">
		<div class="scene-layer" aria-hidden="true" />
		<div class="scene-layer" aria-hidden="true" />
		<a class="skip-story" href="#unsoaped-content">Skip to recap</a>
		<header class="story-nav">
			<NuxtLink
				class="nav-brand"
				:to="{ path: '/unsoaped', query: { year: story.year } }"
				aria-label="Zeepkist Unsoaped community recap"
			>
				Unsoaped
			</NuxtLink>
			<span class="sample-tag">Snapshot</span>
			<nav aria-label="Unsoaped navigation">
				<NuxtLink v-if="player" :to="{ path: '/unsoaped', query: { year: story.year } }"
					>Community recap</NuxtLink
				>
				<NuxtLink v-else :to="{ path: '/unsoaped/me', query: { year: story.year } }"
					>Player recap</NuxtLink
				>
				<button
					title="Reduced Motion"
					class="motion-switch"
					type="button"
					:aria-pressed="reduced"
					aria-label="Reduced Motion"
					@click="toggle"
				>
					<span>Reduced Motion</span>
				</button>
				<details v-if="chaptersUnlocked" ref="chapters-menu" class="chapter-menu">
					<summary>Chapters</summary>
					<ul>
						<li v-for="chapter in chapters" :key="chapter.id">
							<a :href="`#${chapter.id}`" @click="menu?.removeAttribute('open')">{{
								chapter.title
							}}</a>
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
						<h1 data-enter="title" style="--delay: 60ms">
							<span>
								<UnsoapedPlayerName
									v-if="story.story === 'player'"
									:to="`/user/${story.player.steamId}`"
									:name="story.player.name"
								/>
								<template v-else>Zeepkist</template>
							</span>
							<span>Unsoaped<span class="hero-period">.</span></span>
						</h1>
						<p
							v-if="player"
							class="hero-description"
							data-enter="copy"
							style="--delay: 120ms"
						>
							{{ player }}’s year in downhill racing.
						</p>
						<p v-else class="hero-description" data-enter="copy" style="--delay: 120ms">
							Downhill racing in {{ story.year }}.
						</p>
						<a
							v-if="firstChapter"
							class="begin-story"
							data-enter="copy"
							style="--delay: 180ms"
							:href="`#${firstChapter}`"
							>Relive {{ story.year }}
							<UIcon name="i-tabler-arrow-down" aria-hidden="true"
						/></a>
					</div>
					<div class="hero-graphic">
						<UnsoapedArt
							data-enter="art"
							style="--delay: 120ms"
							art="track"
							:track="player ? cover : undefined"
							photo
							eager
							:alternate="Boolean(player)"
						/>
					</div>
				</div>
			</section>

			<section
				v-for="chapter in chapters"
				:id="chapter.id"
				:key="chapter.id"
				class="story-chapter"
				tabindex="-1"
				:data-theme="chapter.theme"
				:data-texture="chapter.texture"
				:aria-labelledby="`${chapter.id}-heading`"
			>
				<UnsoapedSummary
					v-if="chapter.blocks[0]?.type === 'summary'"
					:summary="chapter.blocks[0]"
					:line="chapter.scenes[0]?.line"
					:chapters="chapters"
					:player="player"
					:through="through"
				/>
				<template v-else>
					<section
						v-for="(scene, index) in chapter.scenes"
						:key="scene.key"
						class="story-scene"
						:data-shape="scene.shape"
						:aria-label="scene.line"
					>
						<div
							v-if="index === 0"
							class="chapter-intro"
							:class="{ 'is-pinned': chapter.pinned }"
						>
							<div
								class="chapter-frame"
								:class="{
									'backdrop-frame': chapter.art === 'medals' || chapter.backdrop,
								}"
							>
								<UnsoapedMedalBackdrop v-if="chapter.art === 'medals'" />
								<UnsoapedChapterBackdrop
									v-else-if="chapter.backdrop"
									:scene="chapter.backdrop"
								/>
								<div class="chapter-copy">
									<h2 data-enter="title" :id="`${chapter.id}-heading`">
										{{ chapter.title }}
									</h2>
									<p data-enter="copy" style="--delay: 60ms">{{ scene.line }}</p>
								</div>
								<UnsoapedArt
									v-if="
										chapter.art !== 'none' &&
										chapter.art !== 'medals' &&
										!chapter.backdrop
									"
									class="chapter-graphic"
									data-enter="art"
									:art="chapter.art"
									:photo="
										chapter.art === 'track' &&
										chapter.id !== 'racing' &&
										chapter.id !== 'recap'
									"
									:alternate="Boolean(player)"
									:track="
										player && chapter.id === 'creations'
											? mostPlayedCreation
											: undefined
									"
								/>
							</div>
						</div>
						<div
							class="chapter-blocks"
							:class="{
								'award-spread':
									scene.blocks.length > 0 &&
									scene.blocks.every(
										({ type, id }) =>
											type === 'award' || id === 'community-hall-of-fame',
									),
							}"
						>
							<UnsoapedSceneLead
								v-if="index || scene.highlight"
								:scene="scene"
								:opening="index === 0"
								:motion="ready && !reduced"
							/>
							<template v-for="(block, position) in scene.blocks" :key="block.id">
								<h3
									v-if="
										block.awardGroup &&
										block.awardGroup !== scene.blocks[position - 1]?.awardGroup
									"
									class="award-group"
									data-enter="copy"
								>
									{{ block.awardGroup }}
								</h3>
								<UnsoapedBlock
									:class="{ 'award-standing': block.awardGroup }"
									:style="{ '--delay': `${(position % 3) * 60}ms` }"
									:block="block"
									:featured="
										block.type === 'stats' &&
										!block.awardGroup &&
										(block.id.endsWith('year-in-numbers') ||
											(scene.blocks.length === 1 &&
												block.id !== 'adventure-awaits'))
									"
								/>
							</template>
						</div>
					</section>
				</template>
			</section>
		</main>
	</div>
</template>

<style scoped>
.unsoaped-story {
	--rail: clamp(1.15rem, 6vw, 7rem);
	--nav-height: 3.75rem;
	--scene-bg: #17131d;
	--scene-fg: #fffaf0;
	--scene-accent: #d4ff50;
}
[data-theme='lime'] {
	--scene-bg: #e6ff55;
	--scene-fg: #1b1322;
	--card-ink: #1b1322;
	--scene-accent: #aab8ff;
}
[data-theme='violet'] {
	--scene-bg: #331e73;
	--scene-fg: #fff7ec;
	--card-ink: #fff7ec;
	--scene-accent: #e6ff55;
}
[data-theme='ice'] {
	--scene-bg: #bfdfff;
	--scene-fg: #161d38;
	--card-ink: #161d38;
	--scene-accent: #fff1be;
}
[data-theme='orange'] {
	--scene-bg: #ff9a54;
	--scene-fg: #30152c;
	--card-ink: #30152c;
	--scene-accent: #ffd3b8;
}
[data-theme='pink'] {
	--scene-bg: #ffc9db;
	--scene-fg: #3a1832;
	--card-ink: #3a1832;
	--scene-accent: #edff80;
}
[data-theme='ink'] {
	--scene-bg: #17131d;
	--scene-fg: #fff5e3;
	--card-ink: #fff5e3;
	--scene-accent: #f5c66f;
}
.skip-story {
	position: fixed;
	z-index: 20;
	top: 0.55rem;
	left: 0.55rem;
	padding: 0.7rem;
	background: #17131d;
	color: white;
	transform: translateY(-180%);
}
.skip-story:focus {
	transform: none;
}
.story-nav {
	position: sticky;
	z-index: 5;
	inset-block-start: 0;
	min-height: var(--nav-height);
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.65rem;
	padding-inline: var(--rail);
	background: #17131d;
	color: #fffaf0;
	font-size: clamp(0.72rem, 2.8vw, 0.9rem);
	font-weight: 780;
}
.story-nav nav {
	display: flex;
	align-items: center;
	gap: clamp(0.7rem, 3vw, 2rem);
}
.story-nav nav a:hover {
	text-decoration: underline;
}
.nav-brand {
	letter-spacing: normal;
	font-weight: 950;
}
.sample-tag {
	margin-inline-end: auto;
	padding-inline: 0.33rem;
	font-size: 0.64rem;
	letter-spacing: 0.04em;
}
.chapter-menu summary {
	cursor: pointer;
}
.chapter-menu ul {
	position: absolute;
	inset-block-start: 100%;
	inset-inline-end: var(--rail);
	min-width: min(17rem, 85vw);
	max-height: 75dvh;
	overflow-y: auto;
	padding: 0.5rem;
	background: #17131d;
}
.chapter-menu a {
	display: block;
	padding: 0.5rem;
}
.reading-progress {
	display: none;
}
.story-hero,
.story-chapter {
	color: var(--scene-fg);
	background: var(--scene-bg);
}
.story-hero {
	position: relative;
	display: grid;
	align-content: space-between;
	min-height: calc(100svh - var(--nav-height));
	isolation: isolate;
	overflow: clip;
}
.hero-grid {
	position: relative;
	display: grid;
	align-items: center;
	grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
	gap: clamp(1.5rem, 5vw, 7rem);
	min-height: calc(100svh - var(--nav-height));
	padding: clamp(2rem, 5vw, 6rem) var(--rail);
}
.hero-copy {
	min-width: 0;
	position: relative;
	z-index: 1;
}
.hero-copy h1,
.chapter-copy h2 {
	font-family: var(--font-sans);
	font-weight: 900;
	line-height: 1;
	font-kerning: normal;
	letter-spacing: normal;
	overflow-wrap: anywhere;
}
.hero-copy h1 {
	font-size: clamp(2.7rem, 7.65vw, 10rem);
}
.hero-copy h1 > span {
	display: block;
}
.hero-period {
	color: inherit;
}
.hero-description {
	margin-top: clamp(1.2rem, 3vw, 2.8rem);
	font-weight: 650;
	font-size: clamp(1.1rem, 2.5vw, 1.65rem);
}
.begin-story {
	display: inline-flex;
	gap: 1.2rem;
	text-decoration: none;
	align-items: center;
	margin-top: 1.25rem;
	padding: 0.65rem 0.95rem;
	color: var(--scene-bg);
	background: var(--scene-fg);
	font-weight: 850;
}
.hero-graphic {
	position: relative;
	width: 100%;
	transform: rotate(2deg);
	transform-origin: center;
}
.story-scene {
	min-height: calc(100svh - var(--nav-height));
	display: grid;
	align-content: center;
	grid-template-columns: minmax(0, 1fr);
}
.chapter-blocks {
	width: 100%;
}
.story-scene :deep(.story-block:only-of-type) {
	grid-column: 1/-1;
}
.story-scene :deep(.story-block:target) {
	scroll-snap-align: start;
	scroll-margin-block-start: 0;
}
.chapter-intro + .chapter-blocks,
.story-scene :deep(.block-chart),
.story-scene :deep(.block-preview),
.story-scene :deep(.award-group) {
	scroll-snap-align: start;
	scroll-snap-stop: always;
	scroll-margin-block-start: 0;
}
[data-texture='wall'] {
	--texture-wash: color-mix(in srgb, var(--scene-bg) 93%, transparent);
	background-image:
		linear-gradient(var(--texture-wash), var(--texture-wash)),
		url('/unsoaped/found-footage-wall.png');
	background-size: auto, 19rem;
}
.chapter-intro {
	position: relative;
	z-index: 1;
}
.chapter-frame {
	position: relative;
	display: grid;
	place-items: center;
	align-content: center;
	min-height: calc(100svh - var(--nav-height));
	padding: 4rem var(--rail);
	isolation: isolate;
	gap: 2rem;
}
.chapter-copy {
	position: relative;
	text-align: center;
	max-width: 100%;
}
#racing .chapter-frame,
#competitions .chapter-frame {
	padding-block: 30svh;
}
#competitions .chapter-copy h2 {
	font-size: min(10vw, 16svh);
}
.chapter-copy h2 {
	letter-spacing: normal;
	font-size: clamp(3rem, 10vw, 11rem);
	text-wrap: balance;
}
.chapter-copy p {
	margin: 1.5rem auto 0;
	max-width: 36rem;
	font-size: clamp(1.06rem, 2.25vw, 1.48rem);
	font-weight: 650;
	text-wrap: balance;
}
.chapter-graphic {
	width: min(70%, 25rem);
}
.backdrop-frame :deep(.chapter-backdrop img),
.backdrop-frame :deep(.medal-backdrop img) {
	/* Half the diagonal clears every rotation. Reserve both ends of the drift. */
	--extent: min(var(--size), 60cqh, 65cqw);
	--radius: calc(var(--extent) * .71 + 1px);
	--travel: min(var(--drift), 5cqh);
	--clearance: calc(var(--radius) + 5cqh);
	inset-block-start: clamp(var(--clearance), var(--y), 100% - var(--clearance));
	inset-inline-start: clamp(var(--radius), var(--x), 100% - var(--radius));
	inline-size: var(--extent);
	block-size: var(--extent);
	object-fit: contain;
	max-inline-size: none;
	translate: -50% -50%;
}
@media (min-width: 751px) {
	.backdrop-frame
		:deep(
			.chapter-backdrop:where(:not([data-scene='competitions'], [data-scene='racing']))
				[data-layer='main']
		) {
		--x: 78%;
		--y: 20%;
		--size: min(30vw, 26cqh);
	}
	.backdrop-frame
		:deep(
			.chapter-backdrop:where(:not([data-scene='competitions'], [data-scene='racing']))
				[data-layer='distant']
		) {
		--x: 16%;
		--y: 20%;
		--size: min(17vw, 18cqh);
	}
	.backdrop-frame
		:deep(
			.chapter-backdrop:where(:not([data-scene='competitions'], [data-scene='racing']))
				[data-layer='edge']
		) {
		--x: 26%;
		--y: 81%;
		--size: min(19vw, 19cqh);
	}
	.backdrop-frame :deep(.medal) {
		--size: min(14vw, 17cqh);
	}
	.backdrop-frame :deep([data-medal='apex']) {
		--x: 69%;
		--y: 20%;
		--size: min(24vw, 26cqh);
	}
	.backdrop-frame :deep([data-medal='expert']) {
		--y: 80%;
	}
	.backdrop-frame :deep([data-medal='silver']) {
		--x: 22%;
	}
	.backdrop-frame :deep([data-medal='bronze']) {
		--x: 17%;
		--y: 81%;
	}
}
@media (min-width: 751px) and (max-height: 500px) {
	.backdrop-frame .chapter-copy h2 {
		font-size: min(9vw, 17svh);
	}
}
.chapter-blocks {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: clamp(1.5rem, 4vw, 4rem) clamp(1.5rem, 5vw, 6rem);
	padding: 0 var(--rail) clamp(2rem, 8vw, 8rem);
	max-width: 112rem;
	margin-inline: auto;
}
/* Summary starts fading awards at 85vh. Let the last card reach 30vh first. */
#awards .story-scene:last-child .chapter-blocks {
	padding-block-end: 55dvh;
}
.award-spread {
	color: #fff5e3;
	--scene-bg: #17131d;
	--scene-fg: #fff5e3;
	--scene-accent: #f5c66f;
	padding-block-start: clamp(1.5rem, 5vw, 4rem);
}
@media (max-width: 750px) {
	.hero-grid {
		grid-template-columns: minmax(0, 1fr);
		align-content: center;
	}
	.hero-copy h1 {
		font-size: min(14vw, 6rem);
	}
	.hero-graphic {
		width: min(100%, 34rem);
		justify-self: center;
		transform: none;
	}
	.chapter-blocks {
		grid-template-columns: minmax(0, 1fr);
	}
	.sample-tag {
		display: none;
	}
	.motion-switch span {
		max-width: 4.8em;
		line-height: 1;
	}
	.story-nav nav {
		gap: 0.4rem;
	}
	.backdrop-frame {
		padding-block-start: min(46svh, 25rem);
	}
	.chapter-copy h2 {
		font-size: 11.5vw;
	}
}
@supports (animation-timeline: view()) {
	@scope (.unsoaped-story[data-active]) {
		.reading-progress {
			display: block;
			position: absolute;
			inset: auto 0 0;
			height: 0.19rem;
			background: #e6ff55;
			transform-origin: left;
			animation: progress linear both;
			animation-timeline: scroll(root block);
		}
		.story-hero,
		.chapter-intro {
			view-timeline: --unsoaped-scene block;
		}
		.story-chapter {
			view-timeline: --unsoaped-art block;
		}
		.hero-graphic {
			animation: hero-drift linear both;
			animation-timeline: scroll(root block);
			animation-range: 0 100svh;
		}
		.is-pinned {
			min-height: 111svh;
		}
		.is-pinned .chapter-frame {
			position: sticky;
			inset-block-start: var(--nav-height);
			min-height: calc(100svh - var(--nav-height));
		}
	}
}
@keyframes progress {
	from {
		transform: scaleX(0);
	}
	to {
		transform: scaleX(1);
	}
}
@keyframes hero-drift {
	to {
		transform: translate3d(-4%, 9%, 0) rotate(-3deg);
	}
}
</style>

<style>
html:has(.unsoaped-story) {
	scroll-snap-type: y mandatory;
	scroll-padding-block-start: 3.75rem;
}
.unsoaped-story :is(.story-hero, .story-scene, #recap) {
	scroll-snap-align: start;
	scroll-snap-stop: always;
}
.unsoaped-story {
	isolation: isolate;
	overflow-x: clip;
	--snap: cubic-bezier(.23, 1, .32, 1);
}
.scene-layer {
	display: none;
	position: fixed;
	inset: 0;
	z-index: -1;
	background: var(--scene-bg);
	pointer-events: none;
}
.unsoaped-story[data-backdrop] .scene-layer {
	display: block;
}
.unsoaped-story[data-backdrop] :is(.story-hero, .story-chapter) {
	background: transparent;
}
.unsoaped-story[data-backdrop] main > section:not([data-current]):not(:has(:focus-visible)) {
	opacity: 0;
	pointer-events: none;
}
.motion-switch {
	display: inline-flex;
	align-items: center;
	gap: 0.35rem;
	cursor: pointer;
	padding: 0.4rem;
	border-radius: 2rem;
}
.motion-switch::before {
	content: '';
	width: 0.8rem;
	height: 0.8rem;
	border-radius: 50%;
	border: 2px solid currentColor;
}
.motion-switch[aria-pressed='true'] {
	background: #e6ff55;
	color: #17131d;
}
.motion-switch[aria-pressed='true']::before {
	background: currentColor;
}
.unsoaped-story .block-award {
	--card-ink: #fff5e3;
}
.unsoaped-story .featured-block {
	justify-content: center;
	text-align: center;
	border: none;
	gap: 2rem;
}
.unsoaped-story .featured-block h3 {
	font-size: clamp(2rem, 5vw, 5rem);
	text-wrap: balance;
}
.unsoaped-story
	:is(
		.block-ranking:not(.block-gallery),
		.block-award,
		.preview-summary,
		.creator-card,
		.block-stats:not(.featured-block)
	) {
	--scene-fg: var(--card-ink, #fff5e3);
	padding: clamp(1rem, 2vw, 2rem);
	background-color: color-mix(in srgb, var(--scene-fg) 7%, var(--scene-bg));
	color: var(--scene-fg);
	border: none;
	border-radius: 1.4rem;
}
.award-group {
	grid-column: 1 / -1;
	margin-top: 1rem;
	text-align: center;
	font-size: clamp(2.5rem, 7vw, 7rem);
	line-height: 1;
	font-weight: 900;
	text-wrap: balance;
}
.unsoaped-story .award-standing {
	text-align: center;
	gap: 0.65rem;
}
.unsoaped-story .award-standing h3 {
	font-size: clamp(1.6rem, 3vw, 3rem);
}
.unsoaped-story .award-standing .block-description {
	text-wrap: balance;
}
.unsoaped-story .featured-block:has(.level-card) .stat-art {
	display: none;
}
.unsoaped-story .story-block:has(> .metric-grid .level-card) {
	container: level-stats / inline-size;
}
.unsoaped-story .block-stats:not(.featured-block):has(.level-card) {
	background: transparent;
	padding: 0;
	border-radius: 0;
}
@media (min-width: 751px) {
	.unsoaped-story .chapter-blocks {
		align-items: start;
		gap: 2rem;
	}
	.unsoaped-story
		:is(.chapter-blocks, .track-previews:not(.round-grid, .ranked-grid))
		> [data-enter='card']:nth-child(even) {
		margin-top: 3.5rem;
	}
}
@media (min-width: 1250px) {
	.unsoaped-story .award-spread {
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}
}
@media (max-width: 750px) {
	.unsoaped-story .track-previews {
		grid-template-columns: minmax(0, 1fr);
	}
}
.unsoaped-story[data-active] [data-enter] {
	--rise: 24px;
	--zoom: 1;
	--tilt-in: 0deg;
	--shift: 0px;
	--duration: 400ms;
}
.unsoaped-story[data-active] [data-enter='title'] {
	--zoom: .88;
	--duration: 600ms;
}
.unsoaped-story[data-active] [data-enter='art'] {
	--zoom: .85;
	--rise: 42px;
	--duration: 600ms;
}
.unsoaped-story[data-active] [data-enter='stat'] {
	--zoom: .8;
	--rise: 0px;
	--duration: 600ms;
}
.unsoaped-story[data-active] [data-enter='card'] {
	--rise: 64px;
	--tilt-in: -2deg;
	--duration: 500ms;
}
.unsoaped-story[data-active] [data-enter='card']:nth-child(even) {
	--tilt-in: 2deg;
}
.unsoaped-story[data-active] .story-scene[data-shape='steps'] [data-enter='card'] {
	--tilt-in: 0deg;
	--rise: 3rem;
	--zoom: .94;
}
.unsoaped-story[data-active] .story-scene[data-shape='road'] [data-enter='card'] {
	--shift: -4vw;
	--rise: 0px;
}
.unsoaped-story[data-active] .story-scene[data-shape='road'] [data-enter='card']:nth-child(odd) {
	--shift: 4vw;
}
.unsoaped-story[data-active] .story-scene[data-shape='peak'] [data-enter='stat'] {
	--rise: 2rem;
	--zoom: .72;
}
.unsoaped-story[data-active] [data-enter='row'] {
	--shift: -24px;
	--rise: 0px;
	--duration: 300ms;
}
.unsoaped-story[data-active] [data-enter]:not([data-shown], :focus-within, :target) {
	opacity: 0;
}
.unsoaped-story[data-active] [data-shown]:not(:focus-within, :target, [data-enter='phrase']) {
	animation: unsoaped-in var(--duration) var(--snap) var(--delay, 0ms) backwards;
}
.unsoaped-story[data-active] [data-current] .finish-sheet {
	animation: summary-fade 400ms var(--snap) backwards;
}
@keyframes summary-fade {
	from {
		opacity: 0;
	}
}
@keyframes unsoaped-in {
	from {
		opacity: 0;
		translate: var(--shift) var(--rise);
		scale: var(--zoom);
		rotate: var(--tilt-in);
	}
}
.unsoaped-story[data-active] :is(.featured-block, .award-standing) dd:has(.lead-counter) {
	display: grid;
}
.unsoaped-story[data-active] :is(.featured-block, .award-standing) .count-final {
	grid-area: 1/1;
	opacity: 0;
}
.unsoaped-story[data-active] :is(.featured-block, .award-standing) .lead-counter {
	grid-area: 1/1;
	display: inline;
	font-variant-numeric: tabular-nums;
}
.unsoaped-story[data-active]
	[data-shown]
	:is(
		.v-charts-bar-rectangle,
		.v-charts-pie,
		.vc-funnel-layered-shape,
		.vc-funnel-classic-shape
	) {
	transform-box: fill-box;
	transform-origin: center bottom;
	animation: unsoaped-bar 500ms var(--snap) backwards;
}
@supports (animation-delay: calc(sibling-index() * 60ms)) {
	.unsoaped-story[data-active] [data-shown] .v-charts-bar-rectangle {
		animation-delay: calc(mod(sibling-index() - 1, 12) * 60ms);
	}
}
@keyframes unsoaped-bar {
	from {
		scale: 1 0;
		opacity: 0;
	}
}
</style>
