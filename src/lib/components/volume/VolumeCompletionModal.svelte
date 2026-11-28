<script lang="ts">
	import BaseModal from '$lib/components/overlay/BaseModal.svelte';
	import { Button } from '$lib/components/ui/button';
	import BlurhashImage from '$lib/components/common/BlurhashImage.svelte';
	import type { OfflineVolume } from '$lib/client/db';
	import type { SiteSupportSettings } from '$lib/types/site';
	import SupportBlock from '$lib/components/support/SupportBlock.svelte';
	import { formatVolumeLabel } from '$lib/utils/format';
	import { Play, BookCheck, Clock } from '@lucide/svelte';
	import { strings } from '$lib/constants/strings';

	interface Props {
		open: boolean;
		currentVolume: OfflineVolume | undefined;
		nextVolume?: OfflineVolume | null;
		support?: SiteSupportSettings;
		onPlayNextVolume?: () => void;
	}

	let {
		open = $bindable(false),
		currentVolume,
		nextVolume = null,
		support,
		onPlayNextVolume
	}: Props = $props();

	let wasOpen = false;

	$effect(() => {
		if (open && !wasOpen) {
			try {
				const jingle = new Audio('/audio/volume-complete.mp3');
				jingle.volume = 0.6;
				jingle.play().catch(() => {});
			} catch {
				// Autoplay restriction or audio API unavailable
			}
		}
		wasOpen = open;
	});

	function handlePlayNext() {
		open = false;
		if (onPlayNextVolume) onPlayNextVolume();
	}
</script>

<BaseModal
	bind:open
	title={nextVolume ? strings.volume.nextVolume : strings.volume.volumeFinishedHeading}
	description={nextVolume
		? strings.volume.nextVolumeDescription(currentVolume?.volumeNumber ?? 1)
		: currentVolume?.status === 'completed'
			? strings.volume.volumeFinishedAll
			: strings.volume.volumeOngoing}
	widthClass="max-h-[90vh] overflow-y-auto sm:max-w-2xl"
>
	<div class="my-2 space-y-4">
		<!-- Next volume promo card -->
		{#if nextVolume}
			<div
				class="flex flex-col items-center gap-4 rounded-2xl border border-primary/30 bg-primary/5 p-3.5 shadow-sm sm:flex-row"
			>
				{#if nextVolume.coverUrl}
					<BlurhashImage
						src={nextVolume.coverUrl}
						blurhash={nextVolume.blurhash}
						alt={nextVolume.title}
						class="h-24 w-17 shrink-0 rounded-xl shadow-md"
					/>
				{/if}
				<div class="flex-1 text-center sm:text-left">
					<span class="text-xs font-bold tracking-wider text-primary uppercase">
						{formatVolumeLabel(nextVolume)}
					</span>
					<h3 class="text-base font-bold text-foreground sm:text-lg">
						{nextVolume.title}
					</h3>
					{#if nextVolume.description}
						<p class="mt-1 line-clamp-2 text-xs text-muted-foreground">
							{nextVolume.description}
						</p>
					{/if}
					<Button size="sm" class="mt-2.5 w-full gap-2 sm:w-auto" onclick={handlePlayNext}>
						<Play class="h-3.5 w-3.5 fill-current" />
						<span>{strings.volume.playNextVolume}</span>
					</Button>
				</div>
			</div>
		{:else}
			<div class="flex items-center gap-3 rounded-2xl border border-border/60 bg-muted/30 p-3.5">
				{#if currentVolume?.status === 'completed'}
					<BookCheck class="h-7 w-7 shrink-0 text-emerald-500" />
					<div>
						<h4 class="text-sm font-semibold">{strings.volume.volumeReleasedStatus}</h4>
						<p class="text-xs text-muted-foreground">{strings.volume.volumeReleasedStatusDesc}</p>
					</div>
				{:else}
					<Clock class="h-7 w-7 shrink-0 text-amber-500" />
					<div>
						<h4 class="text-sm font-semibold">{strings.volume.volumeRecordingStatus}</h4>
						<p class="text-xs text-muted-foreground">
							{strings.volume.volumeRecordingStatusDesc}
						</p>
					</div>
				{/if}
			</div>
		{/if}

		<!-- Author support section -->
		<div class="border-t border-border/60 pt-3.5">
			<h4 class="mb-2.5 text-sm font-bold text-foreground">{strings.support.title}</h4>
			<SupportBlock {support} compact />
		</div>
	</div>
</BaseModal>
