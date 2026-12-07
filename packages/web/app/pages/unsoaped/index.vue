<script setup lang="ts">
import { unsoapedFixture } from '~/components/unsoaped/story-content'

definePageMeta({ layout: 'unsoaped' })
useSeoMeta({ title: 'Zeepkist Unsoaped 2026', description: 'Explore the 2026 Zeepkist community snapshot.', robots: 'noindex' })
</script>

<template>
	<UnsoapedStory :story="unsoapedFixture.community" />
</template>
