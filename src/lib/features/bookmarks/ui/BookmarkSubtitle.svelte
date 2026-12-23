<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	interface Props {
		broadcastId?: string | null;
		broadcastBookTitle?: string | null;
		broadcastVolumeTitle?: string | null;
		bookTitle?: string | null;
		volumeTitle?: string | null;
		bookHref: string;
		volumeHref: string;
	}

	let {
		broadcastId,
		broadcastBookTitle,
		broadcastVolumeTitle,
		bookTitle,
		volumeTitle,
		bookHref,
		volumeHref
	}: Props = $props();
</script>

<p class="truncate text-xs text-muted-foreground">
	{#if broadcastId}
		<span
			>{broadcastBookTitle ?? bookTitle ?? 'HEDGEHOG.INC'}{#if broadcastVolumeTitle}
				· {broadcastVolumeTitle}{/if}</span
		>
	{:else if bookTitle}
		<a href={bookHref} class="hover:text-foreground hover:underline">{bookTitle}</a>
		{#if volumeTitle}
			<span> &bull; </span>
			<a href={volumeHref} class="hover:text-foreground hover:underline">{volumeTitle}</a>
		{/if}
	{:else if volumeTitle}
		<a href={volumeHref} class="hover:text-foreground hover:underline">{volumeTitle}</a>
	{/if}
</p>
