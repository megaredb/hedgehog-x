<script lang="ts">
	import type { Snippet } from 'svelte';
	import { isFileDragEvent } from '$lib/shared/lib/device';
	import { UploadCloud } from '@lucide/svelte';

	interface Props {
		label: string;
		dropText: string;
		onfiles: (files: File[]) => void;
		children: Snippet;
	}

	let { label, dropText, onfiles, children }: Props = $props();
	let fileDragActive = $state(false);
	let fileDragDepth = $state(0);

	function resetFileDrag() {
		fileDragDepth = 0;
		fileDragActive = false;
	}

	function handleFileDragEnter(event: DragEvent) {
		if (!isFileDragEvent(event)) return;
		event.preventDefault();
		fileDragDepth += 1;
		fileDragActive = true;
	}

	function handleFileDragOver(event: DragEvent) {
		if (!isFileDragEvent(event)) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
		fileDragActive = true;
	}

	function handleFileDragLeave() {
		if (!fileDragActive) return;
		fileDragDepth = Math.max(0, fileDragDepth - 1);
		if (fileDragDepth === 0) fileDragActive = false;
	}

	function handleFileDrop(event: DragEvent) {
		if (!isFileDragEvent(event)) return;
		event.preventDefault();
		const files = Array.from(event.dataTransfer?.files ?? []);
		resetFileDrag();
		onfiles(files);
	}
</script>

<div
	class="relative"
	role="region"
	aria-label={label}
	ondragenter={handleFileDragEnter}
	ondragover={handleFileDragOver}
	ondragleave={handleFileDragLeave}
	ondrop={handleFileDrop}
>
	{@render children()}
	{#if fileDragActive}
		<div
			class="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-primary bg-background/90 p-6 text-center backdrop-blur-sm"
		>
			<UploadCloud class="h-6 w-6 text-primary" />
			<p class="text-sm font-medium">{dropText}</p>
		</div>
	{/if}
</div>
