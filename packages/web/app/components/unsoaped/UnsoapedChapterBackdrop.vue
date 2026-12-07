<script setup lang="ts">
const scenes = {
	racing: [
		{ layer: 'distant', src: '/unsoaped/soapbox-blue.png', width: 128, height: 128 },
		{ layer: 'edge', src: '/unsoaped/finish-block.png', width: 128, height: 128 },
		{ layer: 'main', src: '/unsoaped/soapbox-white.png', width: 512, height: 420 },
	],
	building: [
		{ layer: 'distant', src: '/unsoaped/block-corner.png', width: 128, height: 128 },
		{ layer: 'edge', src: '/unsoaped/block-wedge.png', width: 128, height: 128 },
		{ layer: 'main', src: '/unsoaped/block-square.png', width: 128, height: 128 },
	],
	awards: [
		{ layer: 'edge', src: '/assets/medals/MED_Star.png', width: 512, height: 512 },
		{ layer: 'main', src: '/assets/medals/MED_Star.png', width: 512, height: 512 },
	],
} as const

defineProps<{ scene: keyof typeof scenes }>()
</script>

<template>
	<div class="chapter-backdrop" :data-scene="scene" aria-hidden="true">
		<img
			v-for="{ layer, src, width, height } in scenes[scene]"
			:key="layer"
			:data-layer="layer"
			:src="src"
			:width="width"
			:height="height"
			class="backdrop-piece"
			alt=""
			loading="lazy"
			decoding="async"
		>
	</div>
</template>

<style scoped>
.chapter-backdrop {
	position: absolute;
	inset: 0;
	z-index: -1;
	overflow: clip;
	pointer-events: none;
	mask-image: linear-gradient(to right, transparent 13%, black 56%);
}
.chapter-backdrop::before {
	content: '';
	position: absolute;
}
.backdrop-piece {
	position: absolute;
	inset-block-start: var(--y);
	inset-inline-start: var(--x);
	inline-size: var(--size);
	block-size: auto;
	max-inline-size: none;
	translate: -50% -50%;
	transform: rotate(var(--tilt));
	opacity: var(--presence);
}
[data-scene='racing'] [data-layer='main'] {
	--x: 75%; --y: 51%; --size: clamp(14rem, 48vw, 49rem);
	--tilt: -9deg; --drift: 15%; --presence: 1;
}
[data-scene='racing'] [data-layer='distant'] {
	--x: 61%; --y: 22%; --size: clamp(6rem, 18vw, 15rem);
	--tilt: -21deg; --drift: 32%; --presence: .75;
}
[data-scene='racing'] [data-layer='edge'] {
	--x: 94%; --y: 79%; --size: clamp(6rem, 18vw, 14rem);
	--tilt: 12deg; --drift: 41%; --presence: .72;
}
[data-scene='building'] [data-layer='main'] {
	--x: 75%; --y: 43%; --size: clamp(12rem, 38vw, 34rem);
	--tilt: -8deg; --drift: 18%; --presence: 1;
}
[data-scene='building'] [data-layer='distant'] {
	--x: 55%; --y: 66%; --size: clamp(7rem, 23vw, 18rem);
	--tilt: 9deg; --drift: 34%; --presence: .85;
}
[data-scene='building'] [data-layer='edge'] {
	--x: 96%; --y: 67%; --size: clamp(8rem, 26vw, 21rem);
	--tilt: -17deg; --drift: 37%; --presence: .86;
}
[data-scene='awards']::before {
	inset: 15% -7% auto 50%;
	block-size: 67%;
	transform: rotate(-17deg);
}
[data-scene='awards'] [data-layer='main'] {
	--x: 78%; --y: 52%; --size: clamp(12rem, 35vw, 35rem);
	--tilt: -17deg; --drift: 16%; --presence: 1;
}
[data-scene='awards'] [data-layer='distant'] {
	--x: 91%; --y: 24%; --size: clamp(9rem, 25vw, 22rem);
	--tilt: 8deg; --drift: 30%; --presence: .88;
	z-index: 1;
}
[data-scene='awards'] [data-layer='edge'] {
	--x: 57%; --y: 71%; --size: clamp(4rem, 11vw, 9rem);
	--tilt: 21deg; --drift: 45%; --presence: .68;
}
@media (max-width: 750px) {
	.chapter-backdrop {
		inset-block-end: auto;
		block-size: min(44svh, 24rem);
		mask-image: linear-gradient(black 65%, transparent);
	}
	.chapter-backdrop::before { inset-inline-start: 8%; }
	[data-scene='racing'] [data-layer='main'] { --x: 58%; --y: 48%; --size: min(73vw, 28rem); }
	[data-scene='racing'] [data-layer='distant'] { --x: 23%; --y: 26%; }
	[data-scene='racing'] [data-layer='edge'] { --x: 93%; --y: 78%; }
	[data-scene='building'] [data-layer='main'] { --x: 53%; --y: 41%; --size: min(62vw, 22rem); }
	[data-scene='building'] [data-layer='distant'] { --x: 19%; --y: 65%; --size: min(37vw, 12rem); }
	[data-scene='building'] [data-layer='edge'] { --x: 87%; --y: 65%; --size: min(42vw, 15rem); }
	[data-scene='awards'] [data-layer='main'] { --x: 61%; --y: 48%; --size: min(54vw, 18rem); }
	[data-scene='awards'] [data-layer='distant'] { --x: 87%; --y: 27%; }
	[data-scene='awards'] [data-layer='edge'] { --x: 23%; --y: 68%; }
}
@supports (animation-timeline: view()) {
	@media (prefers-reduced-motion: no-preference) {
		.backdrop-piece {
			animation: backdrop-drift linear both;
			animation-timeline: --unsoaped-scene;
			animation-range: cover 0% cover 100%;
		}
	}
}
@keyframes backdrop-drift {
	from { transform: translateY(calc(-1 * var(--drift))) rotate(calc(var(--tilt) - 5deg)); }
	to { transform: translateY(var(--drift)) rotate(calc(var(--tilt) + 5deg)); }
}
</style>
