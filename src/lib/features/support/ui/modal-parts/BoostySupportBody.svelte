<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { ArrowUpRight, Gift, Heart } from '@lucide/svelte';
	import { BoostyIcon } from '$lib/shared/ui/brand-icons';
	import * as Dialog from '$lib/shared/ui/dialog';
	import { strings } from '$lib/shared/constants';

	let {
		displayTitle,
		description,
		subscribeUrl,
		donateUrl
	}: {
		displayTitle: string;
		description: string;
		subscribeUrl: string;
		donateUrl: string;
	} = $props();
</script>

<div class="relative flex flex-col items-center" data-guide="boosty-modal">
	<div class="pointer-events-none absolute top-4 h-44 w-44 rounded-full bg-white/25 blur-3xl"></div>
	<div
		class="relative flex h-24 w-24 items-center justify-center rounded-[28px] border border-white/30 bg-white/20 shadow-xl backdrop-blur-sm"
	>
		<BoostyIcon size={54} />
	</div>

	<Dialog.Title
		class="relative mt-4 text-center text-2xl leading-tight font-extrabold tracking-tight text-white"
	>
		{displayTitle}
	</Dialog.Title>
	{#if description}
		<p class="relative mt-1.5 max-w-[320px] text-center text-sm text-white/85">
			{description}
		</p>
	{/if}
	<Dialog.Description class="sr-only">
		{strings.support.boostyModalHint}
	</Dialog.Description>

	<div class="relative mt-6 grid w-full gap-2.5">
		<a
			href={subscribeUrl}
			target="_blank"
			rel="noopener noreferrer"
			class="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-5 py-3 text-base font-bold text-[#c2410c] shadow-lg transition hover:bg-orange-50 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-orange-600 focus-visible:outline-none"
		>
			<Heart class="h-5 w-5" />
			{strings.support.boostySubscribe}
			<ArrowUpRight class="h-4 w-4" />
		</a>
		<a
			href={donateUrl}
			target="_blank"
			rel="noopener noreferrer"
			class="inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/35 bg-white/10 px-5 py-3 text-base font-bold text-white transition hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-orange-600 focus-visible:outline-none"
		>
			<Gift class="h-5 w-5" />
			{strings.support.boostyDonate}
			<ArrowUpRight class="h-4 w-4" />
		</a>
	</div>

	<p class="relative mt-4 max-w-[320px] text-center text-xs leading-5 text-white/75">
		{strings.support.boostyModalHint}
	</p>
</div>
