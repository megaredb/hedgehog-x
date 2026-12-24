<script lang="ts">
	import './decompose.css';
	import DecomposeEmpty from './DecomposeEmpty.svelte';
	import DecomposeManifestPage from './DecomposeManifestPage.svelte';
	import { findDecomposeManifest } from './manifests';
	import { manifestKey } from './types';

	let { kind, id }: { kind: string; id: string } = $props();

	const manifest = $derived(findDecomposeManifest(kind, id));
</script>

<svelte:head>
	<title>
		{manifest
			? manifest.title + ' — разложение — UI/UX Board'
			: 'Манифест не найден — разложение — UI/UX Board'}
	</title>
</svelte:head>

<div class="dc-root">
	{#if manifest}
		{#key manifestKey(manifest.kind, manifest.id)}
			<DecomposeManifestPage {manifest} />
		{/key}
	{:else}
		<DecomposeEmpty {kind} {id} />
	{/if}
</div>
