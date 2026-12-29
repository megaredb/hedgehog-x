<script lang="ts">
	import { Label } from '$lib/shared/ui/label';
	import { strings } from '$lib/shared/constants';
	import CoverDropzone from '../CoverDropzone.svelte';
	import CoverGallery from '../CoverGallery.svelte';
	import { buildCoverGalleryOptions } from './broadcast-form';

	interface Props {
		coverOptions: Array<{ url: string; label: string }>;
		uploadsEnabled: boolean;
		maxBytes: number;
		editingCoverUrl: string | null;
		coverUrl?: string;
		file?: File | null;
		onChange?: () => void;
	}

	let {
		coverOptions,
		uploadsEnabled,
		maxBytes,
		editingCoverUrl,
		coverUrl = $bindable(''),
		file = $bindable(null),
		onChange
	}: Props = $props();

	const CUSTOM_COVER_VALUE = '__custom_cover_upload__';
	const galleryValue = $derived(file ? CUSTOM_COVER_VALUE : coverUrl);
	const galleryOptions = $derived(
		buildCoverGalleryOptions(
			coverOptions,
			editingCoverUrl,
			strings.broadcasts.formCurrentCoverOption
		)
	);

	function selectGalleryCover(url: string) {
		coverUrl = url;
		// Dropping the staged file makes the server use the gallery cover instead.
		file = null;
		onChange?.();
	}
</script>

<div class="space-y-1 sm:col-span-2">
	<Label class="text-xs">{strings.broadcasts.formCoverLabel}</Label>
	{#if uploadsEnabled}
		<div class="space-y-1.5">
			<p class="text-[11px] font-semibold text-muted-foreground">
				{strings.broadcasts.formCoverUploadLabel}
			</p>
			<CoverDropzone
				existingUrl={editingCoverUrl && coverUrl === editingCoverUrl ? editingCoverUrl : null}
				{maxBytes}
				bind:file
			/>
			<p class="text-[11px] text-muted-foreground">
				{strings.broadcasts.formCoverCustomHint}
			</p>
		</div>
		<div class="space-y-1">
			<CoverGallery options={galleryOptions} value={galleryValue} onSelect={selectGalleryCover} />
			<p class="text-[11px] text-muted-foreground">
				{strings.broadcasts.formCoverGalleryHintCustom}
			</p>
		</div>
	{:else}
		<CoverGallery options={galleryOptions} value={coverUrl} onSelect={selectGalleryCover} />
		<p class="text-[11px] text-muted-foreground">
			{strings.broadcasts.formCoverGalleryHintOnly}
		</p>
		<p class="text-[11px] text-muted-foreground">
			{strings.broadcasts.formCoverDisabledHint}
		</p>
	{/if}
	<input type="hidden" name="coverUrl" value={coverUrl} />
	<input type="hidden" name="removeCover" value={coverUrl ? 'false' : 'true'} />
</div>
