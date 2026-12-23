<template>
	<SidebarPanel>
		<div class="space-y-4">
			<div class="flex items-center gap-3">
				<span
					class="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary"
				>
					<TablerIcon name="package" class="size-5" />
				</span>
				<h2 class="min-w-0 text-lg font-black leading-tight text-highlighted">
					{{ t('mods.modkistPromo.title') }}
				</h2>
			</div>

			<p class="text-sm leading-relaxed text-muted-foreground">
				{{ t('mods.modkistPromo.description') }}
			</p>

			<div class="grid gap-2">
				<UButton
					to="/api/downloads/modkist/stable/msi"
					external
					target="_blank"
					rel="noopener noreferrer"
					color="primary"
					block
				>
					<TablerIcon name="download" class="size-4" />
					{{ t('mods.modkistPromo.download') }}
				</UButton>
				<UButton to="/wiki/setup-modkist" color="neutral" variant="soft" block>
					<TablerIcon name="book" class="size-4" />
					{{ t('mods.modkistPromo.guide') }}
				</UButton>
			</div>
		</div>
	</SidebarPanel>
</template>

<script setup lang="ts">
const { t } = useAppI18n()
</script>
