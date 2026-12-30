<script setup lang="ts">
import { MEDALS, MedalTier } from '~/utils/medals'
</script>

<template>
	<div class="medal-backdrop" data-enter="art" aria-hidden="true">
		<img
			v-for="medal in MEDALS.filter(({ tier }) => tier <= MedalTier.Apex)"
			:key="medal.key"
			:data-medal="medal.key"
			:src="medal.src"
			class="medal"
			alt=""
			width="512"
			height="512"
			loading="lazy"
			decoding="async"
		/>
	</div>
</template>

<style scoped>
.medal-backdrop {
	position: absolute;
	inset: 0;
	z-index: -1;
	container-type: size;
	pointer-events: none;
}
.medal {
	position: absolute;
	transform: rotate(var(--tilt));
	opacity: var(--presence);
}
[data-medal='apex'] {
	--x: 76%;
	--y: 43%;
	--size: clamp(11rem, 30vw, 30rem);
	--tilt: -12deg;
	--drift: 19%;
	--presence: .96;
	z-index: 2;
}
[data-medal='expert'] {
	--x: 57%;
	--y: 67%;
	--size: clamp(7rem, 17vw, 17rem);
	--tilt: 17deg;
	--drift: 24%;
	--presence: .72;
	z-index: 1;
}
[data-medal='author'] {
	--x: 97%;
	--y: 22%;
	--size: clamp(6rem, 15vw, 15rem);
	--tilt: 16deg;
	--drift: 39%;
	--presence: .72;
}
[data-medal='gold'] {
	--x: 93%;
	--y: 77%;
	--size: clamp(7rem, 18vw, 18rem);
	--tilt: -22deg;
	--drift: 26%;
	--presence: .72;
}
[data-medal='silver'] {
	--x: 51%;
	--y: 23%;
	--size: clamp(5rem, 11vw, 11rem);
	--tilt: 22deg;
	--drift: 41%;
	--presence: .64;
}
[data-medal='bronze'] {
	--x: 37%;
	--y: 74%;
	--size: clamp(4rem, 8vw, 8rem);
	--tilt: -20deg;
	--drift: 48%;
	--presence: .62;
}
@media (max-width: 750px) {
	.medal-backdrop {
		inset-block-end: auto;
		block-size: min(45svh, 23rem);
	}
	[data-medal='apex'] {
		--x: 60%;
		--y: 39%;
		--size: clamp(9rem, 42vw, 16rem);
	}
	[data-medal='expert'] {
		--x: 25%;
		--y: 63%;
		--size: clamp(5rem, 25vw, 10rem);
	}
	[data-medal='author'] {
		--x: 95%;
		--y: 24%;
		--size: clamp(5rem, 22vw, 9rem);
	}
	[data-medal='gold'] {
		--x: 89%;
		--y: 65%;
		--size: clamp(5rem, 24vw, 10rem);
	}
	[data-medal='silver'] {
		--x: 25%;
		--y: 20%;
		--size: clamp(3.5rem, 17vw, 7rem);
	}
	[data-medal='bronze'] {
		--x: 4%;
		--y: 51%;
		--size: clamp(3.5rem, 16vw, 6rem);
	}
}
@media (max-width: 750px) and (orientation: landscape) {
	.medal {
		--size: min(14vw, 48cqh);
		--y: 50%;
	}
	[data-medal='bronze'] {
		--x: 10%;
	}
	[data-medal='silver'] {
		--x: 26%;
	}
	[data-medal='expert'] {
		--x: 42%;
	}
	[data-medal='apex'] {
		--x: 58%;
	}
	[data-medal='author'] {
		--x: 74%;
	}
	[data-medal='gold'] {
		--x: 90%;
	}
}
@supports (animation-timeline: view()) {
	@scope (.unsoaped-story[data-active]) {
		.medal {
			animation: medal-drift linear both;
			animation-timeline: --unsoaped-scene;
			animation-range: cover 0% cover 100%;
		}
	}
}
@keyframes medal-drift {
	from {
		transform: translateY(calc(-1 * var(--travel))) rotate(calc(var(--tilt) - 7deg));
	}
	to {
		transform: translateY(var(--travel)) rotate(calc(var(--tilt) + 7deg));
	}
}
</style>
