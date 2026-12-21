<script lang="ts">
	import { onDestroy } from 'svelte';
	import { ImagePlus, Trash2, Upload } from '@lucide/svelte';
	import { strings } from '$lib/constants/strings';

	interface Props {
		name?: string;
		existingUrl?: string | null;
		maxBytes?: number;
		/** Bound so picking a ready-made cover can discard the staged custom file. */
		file?: File | null;
	}

	let {
		name = 'coverFile',
		existingUrl = null,
		maxBytes = 15 * 1024 * 1024,
		file = $bindable(null)
	}: Props = $props();
	const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

	let inputEl = $state<HTMLInputElement | null>(null);
	let previewUrl = $state<string | null>(null);
	let fileName = $state<string | null>(null);
	let error = $state<string | null>(null);
	let dragging = $state(false);

	function revokePreview() {
		if (previewUrl) URL.revokeObjectURL(previewUrl);
		previewUrl = null;
	}

	function applyFile(nextFile: File) {
		error = null;
		if (!ACCEPTED.includes(nextFile.type)) {
			if (inputEl) inputEl.value = '';
			error = strings.broadcasts.coverSupportedFormats;
			return;
		}
		if (nextFile.size > maxBytes) {
			if (inputEl) inputEl.value = '';
			error = strings.broadcasts.coverTooLarge(Math.round(maxBytes / 1024 / 1024));
			return;
		}
		if (!inputEl) return;
		const transfer = new DataTransfer();
		transfer.items.add(nextFile);
		inputEl.files = transfer.files;
		revokePreview();
		previewUrl = URL.createObjectURL(nextFile);
		fileName = nextFile.name;
		file = nextFile;
	}

	function onDrop(event: DragEvent) {
		event.preventDefault();
		dragging = false;
		const file = event.dataTransfer?.files?.[0];
		if (file) applyFile(file);
	}

	function onPick(event: Event) {
		const file = (event.currentTarget as HTMLInputElement).files?.[0];
		if (file) applyFile(file);
	}

	function clearNewFile() {
		revokePreview();
		fileName = null;
		error = null;
		if (inputEl) inputEl.value = '';
		file = null;
	}

	// A ready-made cover selected in the gallery clears the binding; drop the
	// staged custom file from the native input and preview as well.
	$effect(() => {
		if (file !== null) return;
		if (previewUrl) {
			revokePreview();
			fileName = null;
		}
		if (inputEl) inputEl.value = '';
	});

	onDestroy(revokePreview);
</script>

<div class="space-y-2">
	<input
		bind:this={inputEl}
		class="sr-only"
		type="file"
		{name}
		accept="image/png,image/jpeg,image/webp,image/gif"
		onchange={onPick}
	/>

	<div
		role="button"
		tabindex="0"
		class="relative flex min-h-36 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed p-4 text-center transition {dragging
			? 'border-primary bg-primary/10'
			: 'border-border bg-muted/20 hover:border-primary/50 hover:bg-muted/30'}"
		onclick={() => inputEl?.click()}
		onkeydown={(event) => {
			if (event.key === 'Enter' || event.key === ' ') {
				event.preventDefault();
				inputEl?.click();
			}
		}}
		ondragover={(event) => {
			event.preventDefault();
			dragging = true;
		}}
		ondragleave={() => (dragging = false)}
		ondrop={onDrop}
	>
		{#if previewUrl || existingUrl}
			<img
				src={previewUrl ?? existingUrl ?? ''}
				alt={strings.broadcasts.coverAlt}
				class="max-h-40 rounded-lg object-cover"
			/>
			<p class="mt-2 text-[11px] text-muted-foreground">
				{fileName ? strings.broadcasts.coverNewFile(fileName) : strings.broadcasts.coverCurrentHint}
			</p>
			{#if fileName}
				<button
					type="button"
					class="absolute top-2 right-2 inline-flex items-center gap-1 rounded-md bg-background/90 px-2 py-1 text-[10px] text-muted-foreground shadow-sm hover:text-destructive"
					onclick={(event) => {
						event.stopPropagation();
						clearNewFile();
					}}
				>
					<Trash2 class="h-3 w-3" />
					{strings.broadcasts.removeBtn}
				</button>
			{/if}
		{:else}
			<span
				class="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary"
			>
				<ImagePlus class="h-5 w-5" />
			</span>
			<p class="mt-2 text-sm font-medium">{strings.broadcasts.dropCoverHere}</p>
			<p class="mt-0.5 text-[11px] text-muted-foreground">
				{strings.broadcasts.dropCoverHint(Math.round(maxBytes / 1024 / 1024))}
			</p>
		{/if}
	</div>

	{#if previewUrl && !dragging}
		<p class="flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400">
			<Upload class="h-3 w-3" />
			{strings.broadcasts.fileReadyToUpload}
		</p>
	{/if}
	{#if error}
		<p class="text-[11px] text-destructive" role="alert">{error}</p>
	{:else if existingUrl && !fileName}
		<p class="text-[11px] text-muted-foreground">
			{strings.broadcasts.coverDefaultVolumeHint}
		</p>
	{/if}
</div>
