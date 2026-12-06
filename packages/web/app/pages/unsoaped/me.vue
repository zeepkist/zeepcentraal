<script setup lang="ts">
import { unsoapedFixture } from '~/components/unsoaped/story-content'

definePageMeta({ layout: 'unsoaped' })
useSeoMeta({ title: 'Your Zeepkist Unsoaped 2026', description: 'Explore SoapRacer’s fictional Zeepkist year in racing, building and competition.', robots: 'noindex' })
</script>

<template>
	<UnsoapedStory :story="unsoapedFixture.player" />
</template>
