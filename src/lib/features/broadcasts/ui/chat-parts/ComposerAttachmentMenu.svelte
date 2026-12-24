<script lang="ts">
	import { Image as ImageIcon, ListMusic, Paperclip, Users } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';

	interface Props {
		open?: boolean;
		menuEl?: HTMLDivElement | null;
		disabled: boolean;
		onOpenUserPicker: () => void;
		onOpenIllustrationPicker: () => void;
		onOpenMomentPicker: () => void;
	}

	let {
		open = $bindable(false),
		menuEl = $bindable(null),
		disabled,
		onOpenUserPicker,
		onOpenIllustrationPicker,
		onOpenMomentPicker
	}: Props = $props();
</script>

<div bind:this={menuEl} class="relative shrink-0">
	<button
		type="button"
		{disabled}
		class="flex h-9 w-9 items-center justify-center rounded-md border border-input bg-transparent text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
		onclick={() => (open = !open)}
		aria-label={strings.broadcasts.attachmentsAria}><Paperclip class="h-4 w-4" /></button
	>
	{#if open}
		<div
			class="absolute bottom-full left-0 z-50 mb-2 w-44 overflow-hidden rounded-xl border border-border/60 bg-popover p-1 text-popover-foreground shadow-xl"
		>
			<button
				type="button"
				class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-muted"
				onclick={onOpenUserPicker}
				><Users class="h-3.5 w-3.5" /> {strings.broadcasts.mentionUserBtn}</button
			>
			<button
				type="button"
				class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-muted"
				onclick={onOpenIllustrationPicker}
				><ImageIcon class="h-3.5 w-3.5" /> {strings.broadcasts.attachIllustrationBtn}</button
			>
			<button
				type="button"
				class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-muted"
				onclick={onOpenMomentPicker}
				><ListMusic class="h-3.5 w-3.5" /> {strings.broadcasts.attachMomentBtn}</button
			>
		</div>
	{/if}
</div>
