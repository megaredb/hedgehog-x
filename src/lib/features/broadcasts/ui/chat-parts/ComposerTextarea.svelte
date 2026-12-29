<script lang="ts">
	import { Textarea } from '$lib/shared/ui/textarea';
	import { splitMentions } from '$lib/entities/broadcast';

	interface Props {
		value?: string;
		inputEl?: HTMLTextAreaElement | null;
		mirrorEl?: HTMLDivElement | null;
		mentionPattern: RegExp | null;
		maxLength: number;
		disabled: boolean;
		placeholder: string;
		ariaLabel: string;
		onInput: () => void;
		onPaste: (event: ClipboardEvent) => void;
		onKeydown: (event: KeyboardEvent) => void;
		onScroll: () => void;
	}

	let {
		value = $bindable(''),
		inputEl = $bindable(null),
		mirrorEl = $bindable(null),
		mentionPattern,
		maxLength,
		disabled,
		placeholder,
		ariaLabel,
		onInput,
		onPaste,
		onKeydown,
		onScroll
	}: Props = $props();

	const chatTextSegments = $derived(splitMentions(value, mentionPattern));

	$effect(() => {
		// The native scroll event fires before Svelte has rendered the updated mirror,
		// so its scrollHeight is still stale at that point. Re-sync after the DOM update.
		void value;
		if (inputEl && mirrorEl) mirrorEl.scrollTop = inputEl.scrollTop;
	});
</script>

<div class="relative min-w-0 flex-1">
	<!-- prettier-ignore -->
	<div
		bind:this={mirrorEl}
		aria-hidden="true"
		class="pointer-events-none absolute inset-0 overflow-hidden rounded-md border border-transparent px-2.5 py-2 text-base leading-5 break-words whitespace-pre-wrap md:text-sm"
	>
		{#each chatTextSegments as segment, index (index)}{#if segment.mention}<span
					class="font-semibold text-info-400">{segment.text}</span
				>{:else}{segment.text}{/if}{/each}{#if value.endsWith('\n')}<br />{/if}</div>
	<Textarea
		bind:ref={inputEl}
		bind:value
		rows={1}
		maxlength={maxLength}
		{disabled}
		{placeholder}
		aria-label={ariaLabel}
		class="relative max-h-36 min-h-9 resize-none [scrollbar-width:none] bg-transparent py-2 leading-5 text-transparent caret-foreground max-lg:landscape:max-h-24 dark:bg-transparent [&::-webkit-scrollbar]:hidden"
		oninput={onInput}
		onpaste={onPaste}
		onkeydown={onKeydown}
		onscroll={onScroll}
	/>
</div>
