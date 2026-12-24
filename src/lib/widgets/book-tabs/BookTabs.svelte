<script lang="ts">
	import type { Snippet } from 'svelte';
	import * as Tabs from '$lib/shared/ui/tabs';
	import type { VolumeTab, VolumeVersionOption } from '$lib/features/volume/model';
	import VolumePageNav from './VolumePageNav.svelte';

	interface Props {
		value?: VolumeTab;
		chaptersCount: number;
		bookmarksCount: number;
		versionOptions: readonly VolumeVersionOption[];
		selectedVersionId?: string;
		children: Snippet;
	}

	let {
		value = $bindable<VolumeTab>('chapters'),
		chaptersCount,
		bookmarksCount,
		versionOptions,
		selectedVersionId = $bindable('default'),
		children
	}: Props = $props();
</script>

<Tabs.Root bind:value class="w-full">
	<VolumePageNav {chaptersCount} {bookmarksCount} {versionOptions} bind:selectedVersionId />
	{@render children()}
</Tabs.Root>
