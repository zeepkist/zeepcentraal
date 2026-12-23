<script setup lang="ts">
const scenes = {
	racing: [
		{
			layer: 'distant',
			src: 'https://cdn.zeepki.st/assets/cosmetics/1/Zeepkists/Zeepkists_32000000.avif',
			width: 128,
			height: 128,
		},
		{
			layer: 'edge',
			src: 'https://cdn.zeepki.st/assets/cosmetics/1/Hats/Hat_9001.avif',
			width: 128,
			height: 128,
		},
		{
			layer: 'main',
			src: 'https://cdn.zeepki.st/assets/cosmetics/1/Hats/Hat_10000.avif',
			width: 128,
			height: 128,
		},
	],
	building: [
		{
			layer: 'distant',
			src: 'https://cdn.zeepki.st/assets/blocks/101.avif',
			width: 128,
			height: 128,
		},
		{
			layer: 'edge',
			src: 'https://cdn.zeepki.st/assets/blocks/100.avif',
			width: 128,
			height: 128,
		},
		{
			layer: 'main',
			src: 'https://cdn.zeepki.st/assets/blocks/106.avif',
			width: 128,
			height: 128,
		},
	],
	competitions: [
		{
			layer: 'distant',
			src: 'https://cdn.zeepki.st/assets/cosmetics/1/Hats/Hat_43000000.avif',
			width: 128,
			height: 128,
		},
		{
			layer: 'edge',
			src: 'https://cdn.zeepki.st/assets/cosmetics/1/Hats/Hat_57000000.avif',
			width: 128,
			height: 128,
		},
		{
			layer: 'main',
			src: 'https://cdn.zeepki.st/assets/cosmetics/1/Zeepkists/Zeepkists_28003.avif',
			width: 128,
			height: 128,
		},
	],
	cosmetics: [
		{
			layer: 'cosmetic-1',
			src: 'https://cdn.zeepki.st/assets/cosmetics/0.5/Zeepkists/Zeepkists_3000.avif',
			width: 1280,
			height: 720,
		},
		{
			layer: 'cosmetic-2',
			src: 'https://cdn.zeepki.st/assets/cosmetics/0.5/Zeepkists/Zeepkists_2003.avif',
			width: 1280,
			height: 720,
		},
		{
			layer: 'cosmetic-3',
			src: 'https://cdn.zeepki.st/assets/cosmetics/0.5/Zeepkists/Zeepkists_18000.avif',
			width: 1280,
			height: 720,
		},
		{
			layer: 'cosmetic-4',
			src: 'https://cdn.zeepki.st/assets/cosmetics/0.5/Zeepkists/Zeepkists_23000.avif',
			width: 1280,
			height: 720,
		},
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
		/>
	</div>
</template>

<style scoped>
.chapter-backdrop {
	position: absolute;
	inset: 0;
	z-index: -1;
	container-type: size;
	pointer-events: none;
}
.chapter-backdrop::before {
	content: '';
	position: absolute;
}
.backdrop-piece {
	--x: 20%;
	--y: 22%;
	--size: clamp(6rem, 18vw, 18rem);
	--tilt: 10deg;
	--drift: 25%;
	--presence: .85;
	position: absolute;
	transform: rotate(var(--tilt));
	opacity: var(--presence);
}
.chapter-backdrop[data-scene='racing'] [data-layer='distant'] {
	--x: 24%;
	--y: 16%;
	--size: min(25vw, 16svh);
	--tilt: 8deg;
	--depth: 7svh;
	--sway: -4vw;
	--presence: .95;
}
.chapter-backdrop[data-scene='racing'] [data-layer='main'] {
	--x: 75%;
	--y: 27%;
	--size: min(39vw, 28svh);
	--tilt: -10deg;
	--depth: 11svh;
	--sway: 4vw;
	--presence: 1;
}
.chapter-backdrop[data-scene='racing'] [data-layer='edge'] {
	--x: 33%;
	--y: 81%;
	--size: min(22vw, 14svh);
	--tilt: 12deg;
	--depth: 14svh;
	--sway: 6vw;
	--presence: .9;
}
[data-scene='building'] [data-layer='main'] {
	--x: 75%;
	--y: 43%;
	--size: clamp(12rem, 38vw, 34rem);
	--tilt: -8deg;
	--drift: 18%;
	--presence: 1;
}
[data-scene='building'] [data-layer='distant'] {
	--x: 55%;
	--y: 66%;
	--size: clamp(7rem, 23vw, 18rem);
	--tilt: 9deg;
	--drift: 34%;
	--presence: .85;
}
[data-scene='building'] [data-layer='edge'] {
	--x: 96%;
	--y: 67%;
	--size: clamp(8rem, 26vw, 21rem);
	--tilt: -17deg;
	--drift: 37%;
	--presence: .86;
}
.chapter-backdrop:is([data-scene='racing'], [data-scene='competitions']) {
	inset: 0;
	block-size: auto;
}
.chapter-backdrop:is([data-scene='racing'], [data-scene='competitions'], [data-scene='cosmetics'])
	.backdrop-piece {
	scale: none;
	transform: rotate(var(--tilt)) scale(var(--magnification));
	--magnification: 4;
}
.chapter-backdrop .backdrop-piece[src*='/Hats/'] {
	--magnification: 7;
}
.chapter-backdrop[data-scene='competitions'] [data-layer='main'] {
	--x: 69%;
	--y: 84%;
	--size: min(32vw, 18svh);
	--tilt: -8deg;
	--depth: 13svh;
	--sway: -5vw;
	--presence: 1;
}
.chapter-backdrop[data-scene='competitions'] [data-layer='distant'] {
	--x: 15%;
	--y: 15%;
	--size: min(20vw, 11svh);
	--tilt: -14deg;
	--depth: 5svh;
	--sway: 2vw;
	--presence: .85;
}
.chapter-backdrop[data-scene='competitions'] [data-layer='edge'] {
	--x: 85%;
	--y: 15%;
	--size: min(20vw, 12svh);
	--tilt: 13deg;
	--depth: 10svh;
	--sway: -3vw;
	--presence: .95;
}
[data-scene='cosmetics'] [data-layer='cosmetic-1'] {
	--x: 19%;
	--y: 25%;
	--size: clamp(7rem, 19vw, 19rem);
	--tilt: -16deg;
	--depth: 8svh;
	--sway: 3vw;
	--presence: .85;
}
[data-scene='cosmetics'] [data-layer='cosmetic-2'] {
	--x: 80%;
	--y: 24%;
	--size: clamp(7rem, 20vw, 20rem);
	--tilt: 14deg;
	--depth: 12svh;
	--sway: -4vw;
	--presence: .9;
}
[data-scene='cosmetics'] [data-layer='cosmetic-3'] {
	--x: 18%;
	--y: 62%;
	--size: min(17vw, 17rem, 25cqh);
	--tilt: 15deg;
	--depth: 15svh;
	--sway: -3vw;
	--presence: .75;
}
[data-scene='cosmetics'] [data-layer='cosmetic-4'] {
	--x: 82%;
	--y: 64%;
	--size: min(20vw, 20rem, 28cqh);
	--tilt: -15deg;
	--depth: 10svh;
	--sway: 4vw;
	--presence: .85;
}
[data-scene='awards']::before {
	inset: 15% -7% auto 50%;
	block-size: 67%;
	transform: rotate(-17deg);
}
[data-scene='awards'] [data-layer='main'] {
	--x: 78%;
	--y: 52%;
	--size: clamp(12rem, 35vw, 35rem);
	--tilt: -17deg;
	--drift: 16%;
	--presence: 1;
}
[data-scene='awards'] [data-layer='distant'] {
	--x: 91%;
	--y: 24%;
	--size: clamp(9rem, 25vw, 22rem);
	--tilt: 8deg;
	--drift: 30%;
	--presence: .88;
	z-index: 1;
}
[data-scene='awards'] [data-layer='edge'] {
	--x: 57%;
	--y: 71%;
	--size: clamp(4rem, 11vw, 9rem);
	--tilt: 21deg;
	--drift: 45%;
	--presence: .68;
}
@media (max-width: 750px) {
	.chapter-backdrop {
		inset-block-end: auto;
		block-size: min(44svh, 24rem);
	}
	.chapter-backdrop::before {
		inset-inline-start: 8%;
	}
	[data-scene='building'] [data-layer='main'] {
		--x: 53%;
		--y: 41%;
		--size: min(62vw, 22rem);
	}
	[data-scene='building'] [data-layer='distant'] {
		--x: 19%;
		--y: 65%;
		--size: min(37vw, 12rem);
	}
	[data-scene='building'] [data-layer='edge'] {
		--x: 87%;
		--y: 65%;
		--size: min(42vw, 15rem);
	}
	[data-scene='cosmetics'] [data-layer='cosmetic-1'] {
		--x: 17%;
		--y: 24%;
		--size: min(30vw, 10rem);
	}
	[data-scene='cosmetics'] [data-layer='cosmetic-2'] {
		--x: 78%;
		--y: 23%;
		--size: min(32vw, 11rem);
	}
	[data-scene='cosmetics'] [data-layer='cosmetic-3'] {
		--x: 18%;
		--y: 74%;
		--size: min(28vw, 9rem);
	}
	[data-scene='cosmetics'] [data-layer='cosmetic-4'] {
		--x: 80%;
		--y: 75%;
		--size: min(32vw, 11rem);
	}
	[data-scene='awards'] [data-layer='main'] {
		--x: 61%;
		--y: 48%;
		--size: min(54vw, 18rem);
	}
	[data-scene='awards'] [data-layer='distant'] {
		--x: 87%;
		--y: 27%;
	}
	[data-scene='awards'] [data-layer='edge'] {
		--x: 23%;
		--y: 68%;
	}
}
@supports (animation-timeline: view()) {
	@scope (.unsoaped-story[data-active]) {
		:is([data-scene='racing'], [data-scene='competitions'], [data-scene='cosmetics'])
			.backdrop-piece {
			animation-name: cosmetic-drift;
			animation-timeline: --unsoaped-scene;
		}
		.backdrop-piece {
			animation: backdrop-drift linear both;
			animation-timeline: --unsoaped-art;
			animation-range: cover 0% cover 100%;
		}
	}
}
@keyframes cosmetic-drift {
	from {
		transform: translate(calc(-1 * var(--sway)), calc(-1 * var(--depth)))
			rotate(calc(var(--tilt) - 12deg)) scale(var(--magnification));
	}
	to {
		transform: translate(var(--sway), var(--depth)) rotate(calc(var(--tilt) + 12deg))
			scale(var(--magnification));
	}
}
@keyframes backdrop-drift {
	from {
		transform: translateY(calc(-1 * var(--travel))) rotate(calc(var(--tilt) - 5deg));
	}
	to {
		transform: translateY(var(--travel)) rotate(calc(var(--tilt) + 5deg));
	}
}
</style>
