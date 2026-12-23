<template>
	<LevelCardFrame aria-hidden="true">
		<template #media
			><USkeleton class="absolute inset-0 rounded-none" /><USkeleton
				class="absolute right-2 bottom-2 h-6 w-20"
		/></template>
		<div class="flex items-start gap-2">
			<div class="min-w-0 flex-1 space-y-1">
				<USkeleton class="h-6 w-3/4" /><USkeleton class="h-5 w-28 max-w-full" />
			</div>
			<USkeleton class="size-8" />
		</div>
		<div class="flex gap-2"><USkeleton class="h-6 w-14" /><USkeleton class="h-6 w-16" /></div>
		<LevelCardStats :metrics="[]" pending />
	</LevelCardFrame>
</template>
