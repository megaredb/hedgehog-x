<script lang="ts">
	import { onMount, tick } from 'svelte';
	import CoverDropzone from '$lib/features/broadcasts/ui/CoverDropzone.svelte';

	type CoverDropzoneForceMode = 'dragover' | 'file' | 'error-type' | 'error-size';

	interface Props {
		/** Synthetic state demonstrated on the board; real users reach the same state by dragging a file. */
		mode: CoverDropzoneForceMode;
		existingUrl?: string | null;
		maxBytes?: number;
	}

	let { mode, existingUrl = null, maxBytes }: Props = $props();

	let host = $state<HTMLDivElement | null>(null);
	let file = $state<File | null>(null);

	function selectFile(input: HTMLInputElement, chosen: File) {
		const transfer = new DataTransfer();
		transfer.items.add(chosen);
		input.files = transfer.files;
		input.dispatchEvent(new Event('change', { bubbles: true }));
	}

	onMount(() => {
		let cancelled = false;
		void (async () => {
			await tick();
			const root = host;
			if (!root || cancelled) return;
			const zone = root.querySelector<HTMLElement>('[role="button"]');
			if (!zone) return;

			if (mode === 'dragover') {
				zone.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true }));
				return;
			}

			let chosen: File;
			if (mode === 'file') {
				try {
					const response = await fetch('/img/overlord.webp');
					if (!response.ok) throw new Error('cover fixture fetch failed');
					const blob = await response.blob();
					chosen = new File([blob], 'overlord-cover.webp', { type: 'image/webp' });
				} catch {
					chosen = new File([new Blob(['demo'])], 'cover.png', { type: 'image/png' });
				}
			} else if (mode === 'error-type') {
				chosen = new File(['not an image'], 'notes.txt', { type: 'text/plain' });
			} else {
				const limit = maxBytes ?? 15 * 1024 * 1024;
				chosen = new File([new Uint8Array(limit + 1)], 'too-big-cover.png', {
					type: 'image/png'
				});
			}

			if (cancelled) return;
			const input = root.querySelector<HTMLInputElement>('input[type="file"]');
			if (input) selectFile(input, chosen);
		})();
		return () => {
			cancelled = true;
		};
	});
</script>

<div bind:this={host} class="dnd-cover-force" data-force-mode={mode}>
	<CoverDropzone {existingUrl} {maxBytes} bind:file />
</div>

<style>
	.dnd-cover-force {
		width: 360px;
		min-height: 220px;
	}
</style>
