<script setup lang="ts">
import { unsoapedFixture } from '~/components/unsoaped/story-content'

definePageMeta({ layout: 'unsoaped' })
useSeoMeta({ title: `${unsoapedFixture.player.player.name} Unsoaped 2026`, description: 'Explore the featured player’s racing, building and competition statistics.', robots: 'noindex' })
</script>

<template>
	<UnsoapedStory :story="unsoapedFixture.player" />
</template>
