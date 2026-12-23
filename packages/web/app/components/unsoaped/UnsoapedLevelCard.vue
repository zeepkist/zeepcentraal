<script setup lang="ts">
defineProps<{
	name: string
	to: string
	image?: string
	author?: string
	authorSteamId?: string
	eager?: boolean
	place?: number
}>()
</script>

<template>
	<span class="level-card">
		<NuxtLink class="level-link" :to="to">
			<span v-if="place" class="level-place" :class="{ winner: place === 1 }"
				>#{{ place }}</span
			>
			<img
				v-if="image"
				:src="image"
				width="640"
				height="360"
				alt=""
				class="level-thumbnail"
				:loading="eager ? 'eager' : 'lazy'"
			/>
			<span class="level-caption">
				<strong>{{ name }}</strong>
				<UIcon name="i-tabler-arrow-up-right" class="level-arrow" aria-hidden="true" />
			</span>
		</NuxtLink>
		<span v-if="author" class="level-credit">
			by <NuxtLink v-if="authorSteamId" :to="`/user/${authorSteamId}`">{{ author }}</NuxtLink>
			<template v-else>{{ author }}</template>
		</span>
		<slot />
	</span>
</template>

<style scoped>
.level-card {
	display: block;
	container-type: inline-size;
	min-width: 0;
	width: 100%;
	overflow: clip;
	border-radius: 1rem;
	background: #17131d;
	color: #fffaf0;
	text-align: start;
	font-size: 1rem;
	line-height: 1.18;
	font-weight: 600;
	letter-spacing: normal;
	box-shadow: 0 0 0 1px color-mix(in srgb, var(--scene-fg) 16%, transparent);
}
.level-place {
	position: absolute;
	inset: 0.8rem auto auto 0.8rem;
	padding: 0.3em 0.65em;
	border-radius: 2rem;
	background: #17131d;
	color: #fffaf0;
	font-weight: 850;
	font-size: clamp(1rem, 5cqi, 1.45rem);
}
.level-place.winner {
	background: #f5c66f;
	color: #17131d;
}
.level-link {
	position: relative;
	display: block;
	color: inherit;
	text-decoration: none;
}
.level-thumbnail {
	display: block;
	width: 100%;
	height: auto;
	aspect-ratio: 16 / 9;
	object-fit: cover;
	background: #30243f;
}
.level-caption {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.65rem;
	padding: clamp(0.75rem, 4cqi, 1.4rem);
	font-size: clamp(1rem, 5.6cqi, 1.55rem);
}
.level-caption strong {
	font-weight: 800;
	overflow-wrap: anywhere;
	text-wrap: pretty;
}
.level-arrow {
	flex: none;
	font-size: 1.15em;
	color: var(--scene-accent);
}
.level-credit {
	display: block;
	padding: 0 clamp(0.75rem, 4cqi, 1.4rem) 1rem;
	margin-top: -0.45rem;
	font-size: 0.9rem;
}
.level-link:is(:hover, :focus-visible) strong,
.level-credit a:is(:hover, :focus-visible) {
	text-decoration: underline;
	text-underline-offset: 0.16em;
}
.level-link:focus-visible {
	outline: 3px solid var(--scene-accent);
	outline-offset: -3px;
}
</style>
