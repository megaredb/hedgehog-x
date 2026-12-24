<script lang="ts">
	import * as Dialog from '$lib/shared/ui/dialog';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { Badge } from '$lib/shared/ui/badge';
	import type { OfflineVolume } from '$lib/features/offline-db';
	import type { SiteSupportSettings } from '$lib/shared/types';
	import SupportBlock from '$lib/features/support/ui/SupportBlock.svelte';
	import { Sparkles } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import {
		VolumeCompletionNextCard,
		VolumeCompletionStatusCard,
		volumeCompletionCopy
	} from './header-parts';

	interface Props {
		open: boolean;
		currentVolume: OfflineVolume | undefined;
		nextVolume?: OfflineVolume | null;
		support?: SiteSupportSettings;
		completionAudio?: { enabled: boolean; url: string };
		onPlayNextVolume?: () => void;
	}

	let {
		open = $bindable(false),
		currentVolume,
		nextVolume = null,
		support,
		completionAudio,
		onPlayNextVolume
	}: Props = $props();

	let wasOpen = false;

	$effect(() => {
		if (open && !wasOpen) {
			try {
				if (completionAudio?.enabled && completionAudio.url) {
					const jingle = new Audio(completionAudio.url);
					jingle.volume = 0.6;
					jingle.play().catch(() => {});
				}
			} catch {
				// Autoplay restriction or audio API unavailable
			}
		}
		wasOpen = open;
	});

	const copy = $derived(volumeCompletionCopy(currentVolume, Boolean(nextVolume)));

	function handlePlayNext() {
		open = false;
		if (onPlayNextVolume) onPlayNextVolume();
	}
</script>

<BaseModal bind:open widthClass="sm:max-w-xl">
	{#snippet header()}
		<Dialog.Header class="text-center sm:text-left">
			<Badge
				variant="secondary"
				class="mb-2 h-auto gap-1.5 self-center rounded-full border-transparent bg-primary/10 px-3 py-1 text-xs font-semibold text-primary sm:self-start"
			>
				<Sparkles class="h-3.5 w-3.5" />
				<span>{strings.volume.volumeCompletedTitle}</span>
			</Badge>
			<Dialog.Title class="text-xl font-bold sm:text-2xl">{copy.heading}</Dialog.Title>
			<Dialog.Description class="text-xs sm:text-sm">{copy.description}</Dialog.Description>
		</Dialog.Header>
	{/snippet}

	<div class="my-4 space-y-6">
		{#if nextVolume}
			<VolumeCompletionNextCard volume={nextVolume} onPlay={handlePlayNext} />
		{:else}
			<VolumeCompletionStatusCard status={copy.status} />
		{/if}

		<!-- Author support section -->
		<div class="border-t border-border/60 pt-4">
			<h4 class="mb-3 text-sm font-bold text-foreground">{strings.support.title}</h4>
			<SupportBlock {support} />
		</div>
	</div>
</BaseModal>
