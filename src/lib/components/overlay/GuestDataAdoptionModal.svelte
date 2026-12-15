<script lang="ts">
	import BaseModal from '$lib/components/overlay/BaseModal.svelte';
	import { Button } from '$lib/components/ui/button';
	import { guestAdoption } from '$lib/client/services/guestAdoption.svelte';
	import { strings } from '$lib/constants/strings';

	const counts = $derived(guestAdoption.request?.counts);
	const accountName = $derived(guestAdoption.accountName);
</script>

<BaseModal
	open={guestAdoption.open}
	title={strings.overlay.adoptTitle}
	description={strings.overlay.adoptDesc}
	onClose={() => guestAdoption.choose('discard')}
>
	<div class="space-y-4 text-sm">
		<p>
			{strings.overlay.adoptQuestionPrefix} <strong>{accountName}</strong>{strings.overlay
				.adoptQuestionSuffix}
		</p>

		{#if counts}
			<ul class="space-y-2 rounded-lg border border-border/60 bg-muted/30 p-3">
				{#if counts.bookmarks > 0}
					<li class="flex justify-between gap-3">
						<span class="text-muted-foreground">{strings.overlay.adoptBookmarks}</span>
						<span class="font-semibold">{counts.bookmarks}</span>
					</li>
				{/if}
				{#if counts.progress > 0}
					<li class="flex justify-between gap-3">
						<span class="text-muted-foreground">{strings.overlay.adoptProgress}</span>
						<span class="font-semibold">{counts.progress}</span>
					</li>
				{/if}
				{#if counts.volumeLikes + counts.chapterLikes > 0}
					<li class="flex justify-between gap-3">
						<span class="text-muted-foreground">{strings.overlay.adoptLikes}</span>
						<span class="font-semibold">{counts.volumeLikes + counts.chapterLikes}</span>
					</li>
				{/if}
			</ul>
		{/if}

		<p class="text-xs text-muted-foreground">
			{strings.overlay.adoptMergeHint}
		</p>
	</div>

	{#snippet footer()}
		<Button variant="outline" onclick={() => guestAdoption.choose('discard')}
			>{strings.overlay.adoptDiscard}</Button
		>
		<Button onclick={() => guestAdoption.choose('import')}>{strings.overlay.adoptImport}</Button>
	{/snippet}
</BaseModal>
