<script setup lang="ts">
const props = defineProps<{ points: { label: string; value: number }[] }>()
const count = new Intl.NumberFormat('en-GB')
const share = new Intl.NumberFormat('en-GB', { style: 'percent', maximumFractionDigits: 1 })
const colors = [
	'#ff9a54',
	'#aab8ff',
	'#ff83be',
	'#55dccc',
	'#ffda65',
	'#9771ea',
	'#94e66f',
	'#fb6781',
	'#66adf6',
	'#ffadcb',
	'#1fbbb0',
	'#ffed98',
	'#bb97ff',
]
const versions = computed(() => {
	const total = props.points.reduce((sum, point) => sum + point.value, 0)
	return props.points.map(({ label, value }, index) => ({
		label,
		value,
		share: share.format(value / total),
		color: colors[index % colors.length],
	}))
})
</script>

<template>
	<div class="version-chart">
		<div class="version-bar" aria-hidden="true" data-enter="plot">
			<span
				v-for="version in versions"
				:key="version.label"
				:style="{ flexGrow: version.value, backgroundColor: version.color }"
				:title="`GTR ${version.label}, ${count.format(version.value)} records, ${version.share}`"
			/>
		</div>
		<dl class="version-key">
			<div
				v-for="(version, index) in versions"
				:key="version.label"
				data-enter="row"
				:style="{ '--delay': `${index * 60}ms` }"
			>
				<dt><span :style="{ backgroundColor: version.color }" />GTR {{ version.label }}</dt>
				<dd>
					<strong>{{ version.share }}</strong> {{ count.format(version.value) }} records
				</dd>
			</div>
		</dl>
	</div>
</template>

<style scoped>
.version-chart {
	--border: #17131d;
}
.version-bar {
	display: flex;
	height: clamp(3rem, 6vw, 5rem);
	border: 3px solid var(--border);
	border-radius: 1rem;
	overflow: hidden;
}
.version-bar span {
	flex-basis: 0;
}

.version-key {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr));
	gap: 1rem;
	margin-top: 1.25rem;
}
dt {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	font-weight: 800;
}
dt span {
	width: 1rem;
	height: 1rem;
	border: 2px solid var(--border);
	border-radius: 0.3rem;
}
dd {
	font-variant-numeric: tabular-nums;
}
strong {
	display: block;
	font-size: clamp(1.6rem, 2.8vw, 2.8rem);
	line-height: 1.2;
	font-weight: 900;
}
@media (max-width: 750px) {
	.version-key {
		grid-template-columns: repeat(2, minmax(0, 1fr));
		font-size: 0.875rem;
	}
}
</style>
