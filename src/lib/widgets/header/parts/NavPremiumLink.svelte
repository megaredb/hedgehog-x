<script lang="ts">
	import { ArrowUpRight, Crown } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';

	let {
		href,
		compact = false,
		subscriptionActive,
		subscriptionLifetime,
		premiumUntil,
		onLinkClick
	}: {
		href: string;
		compact?: boolean;
		subscriptionActive: boolean;
		subscriptionLifetime: boolean;
		premiumUntil: string;
		onLinkClick: () => void;
	} = $props();

	const premiumLabel = $derived(
		subscriptionActive ? strings.nav.myPremium : strings.nav.getPremium
	);
	const premiumAriaLabel = $derived(
		subscriptionActive ? strings.nav.myPremiumAria(premiumUntil) : strings.nav.getPremium
	);

	const CROWN_PATH = 'm3 7 4 4 5-7 5 7 4-4-2 12H5L3 7Z';
	const CROWN_BASE = 'M5 19h14v1.5H5z';
	const ORNAMENTS = [
		{ className: 'absolute top-0 left-2 h-2.5 w-2.5 text-white/30', rotation: '20deg' },
		{ className: 'absolute top-4 left-14 h-3.5 w-3.5 text-white/30', rotation: '-25deg' },
		{ className: 'absolute top-1 left-28 h-3 w-3 text-white/40', rotation: '15deg' },
		{ className: 'absolute bottom-0 left-8 h-3 w-3 text-white/35', rotation: '-18deg' },
		{ className: 'absolute bottom-2 left-22 h-2.5 w-2.5 text-white/30', rotation: '28deg' },
		{ className: 'absolute top-0 right-4 h-3 w-3 text-white/40', rotation: '-20deg' },
		{ className: 'absolute right-12 bottom-1 h-2.5 w-2.5 text-white/35', rotation: '18deg' },
		{ className: 'absolute top-5 right-22 h-2 w-2 text-white/30', rotation: '-30deg' },
		{ className: 'absolute bottom-0 left-38 h-2 w-2 text-white/30', rotation: '22deg' },
		{ className: 'absolute top-2 left-46 h-2.5 w-2.5 text-white/35', rotation: '-15deg' }
	];
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -->

{#if compact}
	<a
		{href}
		data-guide="nav-subscription"
		onclick={onLinkClick}
		title={`${strings.nav.myPremium} — ${premiumUntil}`}
		aria-label={premiumAriaLabel}
		class="mx-auto mb-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm transition hover:brightness-110 {subscriptionLifetime
			? 'bg-warning-400 text-warning-950'
			: 'bg-success-700 text-white'}"
	>
		<Crown class="h-4.5 w-4.5" />
	</a>
{:else}
	<a
		{href}
		data-guide="nav-subscription"
		onclick={onLinkClick}
		class="group relative mb-1.5 flex h-9 shrink-0 items-center gap-2.5 overflow-hidden rounded-lg px-3 shadow-[0_6px_18px_rgba(16,185,129,0.18)] transition hover:brightness-110 max-sm:min-h-11 {subscriptionLifetime
			? 'bg-warning-400 text-warning-950 shadow-[0_6px_18px_rgba(245,158,11,0.25)]'
			: 'bg-success-700 text-white'}"
		title={premiumUntil}
		aria-label={premiumAriaLabel}
	>
		<div class="pointer-events-none absolute inset-0 overflow-hidden rounded-lg" aria-hidden="true">
			{#each ORNAMENTS as ornament (ornament.className)}
				<svg
					class={ornament.className}
					style:transform={`rotate(${ornament.rotation})`}
					viewBox="0 0 24 24"
					fill="currentColor"
				>
					<path d={CROWN_PATH} />
					<path d={CROWN_BASE} />
				</svg>
			{/each}
		</div>
		<Crown class="relative h-4 w-4 shrink-0" />
		<span class="relative truncate text-sm font-bold tracking-tight">{premiumLabel}</span>
		<ArrowUpRight class="relative ml-auto h-3.5 w-3.5 text-white/80" />
	</a>
{/if}
