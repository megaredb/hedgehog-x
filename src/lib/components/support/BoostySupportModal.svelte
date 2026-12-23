<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { ArrowUpRight, Gift, Heart, X } from '@lucide/svelte';
	import BoostyIcon from '$lib/components/ui/brand-icons/BoostyIcon.svelte';
	import * as Dialog from '$lib/components/ui/dialog';
	import BaseModal from '$lib/components/overlay/BaseModal.svelte';
	import { strings } from '$lib/constants/strings';
	import { DEFAULT_BOOSTY_URL } from '$lib/types/site';
	import { getBoostyDonateUrl } from '$lib/utils/boosty';

	let {
		open = $bindable(false),
		title = 'Boosty',
		description = '',
		boostyUrl = DEFAULT_BOOSTY_URL
	}: { open?: boolean; title?: string; description?: string; boostyUrl?: string } = $props();

	const displayTitle = $derived(title.trim() || 'Boosty');
	const subscribeUrl = $derived(boostyUrl.trim() || DEFAULT_BOOSTY_URL);
	const donateUrl = $derived(getBoostyDonateUrl(subscribeUrl));

	const sheetBackground =
		'radial-gradient(ellipse at 50% 30%, #ffc273 0%, transparent 58%), linear-gradient(145deg, #f15f2c, #ff8240 55%, #e9471f)';
</script>

<BaseModal
	bind:open
	showCloseButton={false}
	contentClass="max-h-[94dvh] sm:max-h-[94dvh] w-[calc(100%-1rem)] sm:w-[calc(100%-1rem)] max-w-[400px] gap-0 sm:gap-0 overflow-hidden border-0 bg-transparent p-0 sm:p-0 shadow-none ring-0"
	bodyClass="contents"
>
	<div
		class="relative max-h-[94dvh] overflow-y-auto overscroll-contain rounded-[32px] px-4 pt-14 pb-5 text-white shadow-2xl"
		style={`background: ${sheetBackground}`}
	>
		<Dialog.Close
			class="absolute top-4 right-4 z-30 flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-black/15 text-white shadow-md transition hover:bg-black/25"
		>
			<X class="h-5 w-5" />
		</Dialog.Close>

		<div class="relative flex flex-col items-center">
			<div
				class="pointer-events-none absolute top-4 h-44 w-44 rounded-full bg-white/25 blur-3xl"
			></div>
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
			{#if description.trim()}
				<p class="relative mt-1.5 max-w-[320px] text-center text-sm text-white/85">
					{description.trim()}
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
	</div>
</BaseModal>
