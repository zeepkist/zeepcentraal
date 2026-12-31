<script setup lang="ts">
const image = new URL('/assets/unsoaped/og-image.avif', useSiteConfig().url).href
useSeoMeta({
	ogImage: image,
	ogImageAlt: 'Zeepkist Unsoaped',
	ogImageWidth: 1200,
	ogImageHeight: 630,
	twitterCard: 'summary_large_image',
	twitterImage: image,
	twitterImageAlt: 'Zeepkist Unsoaped',
})
</script>

<template>
	<div class="unsoaped-layout">
		<slot />
	</div>
</template>

<style>
.unsoaped-layout {
	min-height: 100dvh;
	background: #161419;
	color: #fffaf0;
	font-family: var(--font-sans);
}
.unsoaped-layout :focus-visible {
	outline: 3px solid currentColor;
	outline-offset: 4px;
}
</style>
