<template>
	<section class="medal-intro">
		<h3 data-enter="copy">Beat Author Time. What’s next?</h3>
		<p data-enter="copy">
			In 2026, ZeepCentraal introduced Expert and Apex medals on its leaderboards.
		</p>
		<div data-enter="card">
			<img src="/assets/medals/MED_Expert.png" alt="" />
			<p>
				<strong>Expert</strong>Go faster than the level creator’s validation run and hit
				Expert Time.
			</p>
		</div>
		<div data-enter="card" style="--delay: 60ms">
			<img src="/assets/medals/MED_Apex.png" alt="" />
			<p>
				<strong>Apex</strong>Already earned Expert? Chase the fastest target on the level.
			</p>
		</div>
		<NuxtLink to="/wiki/zeepcentraal-gtr/medals">How medal times work</NuxtLink>
	</section>
</template>

<style scoped>
.medal-intro {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 2rem;
	align-content: center;
	min-height: 85svh;
	padding-block: 3rem;
	width: 100%;
	max-width: 65rem;
	margin-inline: auto;
	font-size: clamp(1rem, 1.6vw, 1.4rem);
}
@media (max-width: 44rem) {
	.medal-intro {
		grid-template-columns: minmax(0, 1fr);
	}
}
.medal-intro > :is(h3, p, a) {
	grid-column: 1/-1;
	text-align: center;
	text-wrap: balance;
}
.medal-intro h3 {
	font-weight: 820;
	line-height: 1.1;
	overflow-wrap: anywhere;
	font-size: clamp(2.3rem, 5vw, 5rem);
}
.medal-intro div {
	display: flex;
	flex-direction: column;
	text-align: center;
	text-wrap: balance;
	align-items: center;
	gap: 1rem;
	border-top: 2px solid;
	padding-top: 1rem;
}
.medal-intro img {
	width: clamp(4rem, 9vw, 8rem);
}
.medal-intro strong {
	display: block;
	font-size: 1.6em;
}
.medal-intro a {
	text-decoration: underline;
	text-underline-offset: 0.2em;
}
</style>
