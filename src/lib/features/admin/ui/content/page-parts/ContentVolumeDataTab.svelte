<script lang="ts">
	import { Layers } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import VolumeForm from '../VolumeForm.svelte';
	import type { AdminBook, AdminVolume } from '../types';

	let {
		book,
		volume,
		onSaved,
		onDeleted
	}: {
		book: AdminBook | null;
		volume: AdminVolume;
		onSaved: (volumeId: string) => void;
		onDeleted: () => void;
	} = $props();
</script>

<Card class="border-border/50">
	<CardHeader class="pb-3">
		<CardTitle class="flex items-center gap-2 text-base">
			<Layers class="h-4 w-4 text-primary" />
			{adminStrings.contentVolumeDataTitle}
		</CardTitle>
		<CardDescription class="mt-1 text-xs">
			{adminStrings.contentVolumeDataDescPrefix}<span class="font-mono">{volume.id}</span>
		</CardDescription>
	</CardHeader>
	<CardContent>
		{#if book}
			{#key volume.id}
				<VolumeForm bookId={book.id} {volume} {onSaved} {onDeleted} />
			{/key}
		{/if}
	</CardContent>
</Card>
