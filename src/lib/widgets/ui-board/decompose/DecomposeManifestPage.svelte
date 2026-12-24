<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import DecomposeTabs from './DecomposeTabs.svelte';
	import LayerBadge from './LayerBadge.svelte';
	import { decomposeIndexHref, decomposeManifestHref, uiBoardHref } from './links';
	import { manifestChildrenOf, manifestParentOf } from './manifests';
	import { manifestKey, type DecomposeManifest } from './types';

	let { manifest }: { manifest: DecomposeManifest } = $props();

	const parentManifest = $derived(manifestParentOf(manifest));
	const nestedChildren = $derived(manifestChildrenOf(manifest));
</script>

<main class="mx-auto flex w-full max-w-[1400px] flex-col gap-4 px-4 pt-5 pb-16 sm:px-6">
	<nav class="flex flex-wrap items-center gap-2" aria-label="Навигация разложения">
		<a class="dc-back" href={uiBoardHref()}>← к доске</a>
		<a class="dc-back" href={decomposeIndexHref()}>Все манифесты</a>
		<span class="dc-pill ml-auto">dev-only · admin/author</span>
	</nav>

	<header class="flex flex-col gap-2 border-b border-border pb-4">
		<p class="dc-kicker">UI/UX BOARD · DECOMPOSE</p>
		<div class="flex flex-wrap items-end gap-3">
			<h1 class="text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl">
				{manifest.title}
			</h1>
			<LayerBadge layer={manifest.layer} />
		</div>
		<div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
			<span>kind <code class="text-foreground">{manifest.kind}</code></span>
			<span aria-hidden="true">·</span>
			<span>id <code class="text-foreground">{manifest.id}</code></span>
			<span aria-hidden="true">·</span>
			<span>layer <code class="text-foreground">{manifest.layer}</code></span>
			{#if manifest.size}
				<span aria-hidden="true">·</span>
				<span>
					size <code class="text-foreground">{manifest.size.w}×{manifest.size.h}</code>
				</span>
			{/if}
			{#if parentManifest}
				<span aria-hidden="true">·</span>
				<span>
					родитель <a class="dc-inline-link" href={decomposeManifestHref(parentManifest)}
						>{parentManifest.kind}/{parentManifest.id}</a
					>
				</span>
			{/if}
			{#if nestedChildren.length > 0}
				<span aria-hidden="true">·</span>
				<span>
					вложенных <b class="text-foreground">{nestedChildren.length}</b>
				</span>
			{/if}
		</div>
	</header>

	{#key manifestKey(manifest.kind, manifest.id)}
		<DecomposeTabs {manifest} />
	{/key}
</main>
