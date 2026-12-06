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
	font-family: system-ui, sans-serif;
}
.unsoaped-layout :focus-visible {
	outline: 3px solid currentColor;
	outline-offset: 4px;
}
</style>
