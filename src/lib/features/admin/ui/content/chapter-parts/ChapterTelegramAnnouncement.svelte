<script lang="ts">
	import { untrack } from 'svelte';
	import { Check, Copy, Send } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Textarea } from '$lib/shared/ui/textarea';
	import { adminStrings } from '$lib/shared/constants';

	interface Props {
		generatedText: string;
		resetKey: string;
		onToast: (kind: 'success' | 'error', text: string) => void;
	}

	let { generatedText, resetKey, onToast }: Props = $props();

	let showBuilder = $state(false);
	let customText = $state<string | null>(null);
	let copied = $state(false);
	let lastResetKey = untrack(() => resetKey);

	const postText = $derived(customText ?? generatedText);

	$effect(() => {
		if (resetKey === lastResetKey) return;
		lastResetKey = resetKey;
		customText = null;
		copied = false;
	});

	async function copyAnnouncement() {
		if (typeof navigator === 'undefined' || !navigator.clipboard) return;
		try {
			await navigator.clipboard.writeText(postText);
			copied = true;
			onToast('success', adminStrings.chapterTelegramCopied);
			setTimeout(() => {
				copied = false;
			}, 2000);
		} catch {
			onToast('error', adminStrings.chapterTelegramCopyError);
		}
	}
</script>

<div class="space-y-2.5 rounded-lg border border-border/50 bg-muted/10 p-3">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex items-center gap-1.5 text-xs font-semibold">
			<Send class="h-3.5 w-3.5 text-info-500" />
			<span>{adminStrings.chapterTelegramAnnouncementTitle}</span>
		</div>
		<Button type="button" size="xs" variant="ghost" onclick={() => (showBuilder = !showBuilder)}>
			{showBuilder ? adminStrings.chapterTelegramHideBtn : adminStrings.chapterTelegramBuildBtn}
		</Button>
	</div>
	{#if showBuilder}
		<Textarea
			rows={5}
			value={postText}
			oninput={(event) => {
				customText = (event.currentTarget as HTMLTextAreaElement).value;
			}}
			class="font-mono text-xs"
		/>
		<div class="flex flex-wrap items-center gap-2">
			<Button
				type="button"
				size="sm"
				variant="secondary"
				class="gap-1.5"
				onclick={copyAnnouncement}
			>
				{#if copied}
					<Check class="h-3.5 w-3.5 text-success-500" />
					{adminStrings.chapterTelegramCopiedBtn}
				{:else}
					<Copy class="h-3.5 w-3.5" />
					{adminStrings.chapterTelegramCopyBtn}
				{/if}
			</Button>
			{#if customText !== null}
				<Button type="button" size="sm" variant="ghost" onclick={() => (customText = null)}>
					{adminStrings.chapterTelegramResetBtn}
				</Button>
			{/if}
		</div>
	{/if}
</div>
