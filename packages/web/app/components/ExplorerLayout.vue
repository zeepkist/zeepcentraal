<template>
	<ShowcasePage class="max-w-[100rem]">
		<slot name="header" />
		<DetailColumns explorer sticky-sidebar>
			<template #sidebar><slot name="sidebar" /></template>
			<slot />
		</DetailColumns>
	</ShowcasePage>
</template>
