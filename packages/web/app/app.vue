<template>
	<UApp>
		<NuxtLayout>
			<NuxtPage />
		</NuxtLayout>
	</UApp>
</template>

<script setup lang="ts">
import { resolveInitialColourMode } from '~/utils/colourMode'

const colourMode = useColorMode()
const { locale, localeProperties } = useI18n()

useHead(() => ({
	htmlAttrs: { lang: localeProperties.value.language ?? locale.value },
}))

if (import.meta.server) {
	useHead({
		htmlAttrs: {
			class: resolveInitialColourMode(colourMode.preference),
		},
	})
}

await useCurrentUser()
</script>
