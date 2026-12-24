<script lang="ts">
	import { ArrowUpRight } from '@lucide/svelte';
	import { BoostyIcon } from '$lib/shared/ui/brand-icons';
	import { strings } from '$lib/shared/constants';
	import {
		SupportCardActionIcon,
		SupportCardDecor,
		SupportCardEyebrow
	} from '$lib/features/support/ui/block-parts/card-kit';

	let {
		title = 'Boosty',
		description = '',
		caption = strings.support.boostyCardLabel,
		class: className = ''
	}: { title?: string; description?: string; caption?: string; class?: string } = $props();

	const displayTitle = $derived(title.trim());
	const displayCaption = $derived(caption.trim());
	const displayDescription = $derived(description.trim());
</script>

<div
	class="relative aspect-[1.586/1] w-full overflow-hidden rounded-2xl bg-[image:var(--gradient-support-boosty)] p-4 text-white shadow-[0_14px_35px_rgba(241,95,44,0.28)] sm:p-5 {className}"
>
	<SupportCardDecor />

	<div class="relative flex items-start justify-between gap-3">
		<div class="flex min-w-0 items-center gap-2.5">
			<BoostyIcon size={30} />
			{#if displayTitle}
				<p class="line-clamp-1 text-xl font-extrabold tracking-tight sm:text-2xl">
					{displayTitle}
				</p>
			{/if}
		</div>
		<SupportCardActionIcon>
			<ArrowUpRight class="h-5 w-5" />
		</SupportCardActionIcon>
	</div>

	<div class="absolute inset-x-4 bottom-4 sm:inset-x-5 sm:bottom-5">
		{#if displayCaption}
			<SupportCardEyebrow>{displayCaption}</SupportCardEyebrow>
		{/if}
		{#if displayDescription}
			<p class="mt-1 line-clamp-2 text-sm leading-snug font-semibold text-white/95">
				{displayDescription}
			</p>
		{/if}
	</div>
</div>
