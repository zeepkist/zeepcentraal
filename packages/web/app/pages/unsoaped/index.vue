<script setup lang="ts">
import { unsoapedFixture } from '~/components/unsoaped/story-content'

definePageMeta({ layout: 'unsoaped' })
useSeoMeta({ title: 'Zeepkist Unsoaped 2026', description: 'Explore a fictional year of Zeepkist community racing, building and awards.', robots: 'noindex' })
</script>

<template>
	<UnsoapedStory :story="unsoapedFixture.community" />
</template>
