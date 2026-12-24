<script lang="ts">
	import type { Component } from 'svelte';
	import { Bell, BookOpen, Clock, Radio, Wallet } from '@lucide/svelte';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import { notificationThumbKind, type NotificationThumbKind } from './notifications-view';

	let {
		kind,
		coverUrl,
		coverBlurhash,
		alt
	}: {
		kind: string;
		coverUrl: string | null;
		coverBlurhash: string | null;
		alt: string;
	} = $props();

	const ICONS: Record<NotificationThumbKind, Component> = {
		payment: Wallet,
		system: Bell,
		proposal: Clock,
		broadcast: Radio,
		book: BookOpen
	};

	const TONES: Record<NotificationThumbKind, string> = {
		payment: 'bg-warning-500/15 text-warning-500',
		system: 'bg-primary/10 text-primary',
		proposal: 'bg-primary/10 text-primary',
		broadcast: 'bg-rose-500/15 text-rose-500',
		book: 'bg-muted text-muted-foreground'
	};

	const thumb = $derived(notificationThumbKind(kind));
	const Icon = $derived(ICONS[thumb]);
</script>

{#if coverUrl}
	<BlurhashImage
		src={coverUrl}
		blurhash={coverBlurhash}
		{alt}
		class="h-14 w-14 shrink-0 rounded-lg object-cover"
		loading="lazy"
	/>
{:else}
	<span class="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg {TONES[thumb]}">
		<Icon class="h-6 w-6" />
	</span>
{/if}
