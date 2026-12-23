<script setup lang="ts">
defineProps<{
	base: string
	ratio: string
	result?: string
	finite?: boolean
}>()
</script>

<template>
	<div class="my-6 overflow-x-auto py-2 text-center text-lg">
		<math display="block">
			<mn>{{ base }}</mn>
			<mo>×</mo>
			<template v-if="finite">
				<mfrac>
					<mrow
						><mn>1</mn><mo>−</mo
						><msup
							><mn>{{ ratio }}</mn
							><mi>n</mi></msup
						></mrow
					>
					<mrow
						><mn>1</mn><mo>−</mo><mn>{{ ratio }}</mn></mrow
					>
				</mfrac>
			</template>
			<template v-else>
				<mo>(</mo><mn>1</mn><mo>+</mo><mn>{{ ratio }}</mn
				><mo>+</mo>
				<msup
					><mn>{{ ratio }}</mn
					><mn>2</mn></msup
				><mo>+</mo><mo>⋯</mo><mo>)</mo>
				<mo>=</mo>
				<mfrac>
					<mn>{{ base }}</mn>
					<mrow
						><mn>1</mn><mo>−</mo><mn>{{ ratio }}</mn></mrow
					>
				</mfrac>
				<mo>=</mo><mn>{{ result }}</mn>
			</template>
		</math>
	</div>
</template>
