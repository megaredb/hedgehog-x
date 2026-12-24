<script lang="ts">
	import { Loader2, UploadCloud } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { adminStrings } from '$lib/shared/constants';
	import { cn, formatBytes } from '$lib/shared/lib/utils';
	import { folderLabel } from './media-library';

	interface Props {
		uploading: boolean;
		uploadProgress: string;
		uploadPercent: number | null;
		uploadBytesLabel: string;
		uploadSpeedLabel: string;
		multiple: boolean;
		mode: 'pick' | 'manage';
		defaultFolder: string;
		activeFolder: string;
		maxBytes: number;
		accept: string | undefined;
		onfiles: (files: FileList | File[]) => void | Promise<void>;
		oncancel: (event: MouseEvent) => void;
	}

	let {
		uploading,
		uploadProgress,
		uploadPercent,
		uploadBytesLabel,
		uploadSpeedLabel,
		multiple,
		mode,
		defaultFolder,
		activeFolder,
		maxBytes,
		accept,
		onfiles,
		oncancel
	}: Props = $props();

	let dragActive = $state(false);
	let fileInput = $state<HTMLInputElement | null>(null);

	function handleDrop(event: DragEvent) {
		event.preventDefault();
		dragActive = false;
		if (event.dataTransfer?.files?.length) {
			void onfiles(event.dataTransfer.files);
		}
	}

	async function handleInputChange(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		if (input.files?.length) await onfiles(input.files);
		input.value = '';
	}
</script>

<button
	type="button"
	class={cn(
		'flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 text-center transition',
		mode === 'pick' ? 'py-3' : 'py-5',
		dragActive
			? 'border-primary bg-primary/10'
			: 'border-border/70 bg-muted/20 hover:border-primary/50 hover:bg-muted/40'
	)}
	onclick={() => fileInput?.click()}
	ondragover={(event) => {
		event.preventDefault();
		dragActive = true;
	}}
	ondragleave={() => (dragActive = false)}
	ondrop={handleDrop}
	disabled={uploading}
>
	{#if uploading}
		<Loader2 class="h-6 w-6 animate-spin text-primary" />
		<span class="text-sm font-medium">{uploadProgress || adminStrings.r2UploadingProgress}</span>
		{#if uploadPercent !== null}
			<div class="mt-1 w-full max-w-xs space-y-1">
				<div class="h-1.5 w-full overflow-hidden rounded-full bg-muted">
					<div
						class="h-full bg-primary transition-[width] duration-150"
						style="width: {uploadPercent}%"
					></div>
				</div>
				<div class="flex items-center justify-between text-[11px] text-muted-foreground">
					<span>{uploadBytesLabel}</span>
					<span class="font-mono">{uploadPercent}%</span>
				</div>
				{#if uploadSpeedLabel}
					<div class="text-[11px] text-muted-foreground">{uploadSpeedLabel}</div>
				{/if}
			</div>
		{/if}
	{:else}
		<UploadCloud class="h-6 w-6 text-primary" />
		<span class="text-sm font-medium">
			Перетащите {multiple || mode === 'manage' ? 'один или несколько файлов' : 'файл'} или выберите на
			диске
		</span>
		<span class="text-[11px] text-muted-foreground">
			Папка: <strong>{folderLabel(defaultFolder || activeFolder || 'по типу')}</strong> · SHA-256
			защита от дубликатов
			{#if maxBytes}· до {formatBytes(maxBytes)}{/if}
		</span>
	{/if}
</button>
{#if uploading}
	<div class="flex justify-center">
		<Button type="button" size="sm" variant="outline" onclick={oncancel}>Отменить загрузку</Button>
	</div>
{/if}
<input
	bind:this={fileInput}
	type="file"
	class="hidden"
	multiple={multiple || mode === 'manage'}
	{accept}
	onchange={handleInputChange}
/>
