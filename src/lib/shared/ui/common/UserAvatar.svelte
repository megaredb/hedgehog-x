<script lang="ts">
	import { Crown } from '@lucide/svelte';
	import { cn } from '$lib/shared/lib/utils';
	import { userAvatarInitial } from '$lib/shared/lib/user-avatar';
	import { getAvatarMetrics } from './avatar-metrics';

	interface Props {
		src?: string | null;
		name?: string | null;
		premium?: boolean;
		/** Lifetime subscribers keep the amber infinity frame; regular ones use green + crown. */
		premiumLifetime?: boolean;
		size?: number;
		alt?: string | null;
		/** Set when the display name is already visible next to the avatar. */
		decorative?: boolean;
		loading?: 'eager' | 'lazy';
		fetchpriority?: 'high' | 'low' | 'auto';
		decoding?: 'sync' | 'async' | 'auto';
		showPremiumBadge?: boolean;
		premiumLabel?: string;
		class?: string;
		badgeRingClass?: string;
		title?: string;
	}

	let {
		src = null,
		name = null,
		premium = false,
		premiumLifetime = false,
		size = 40,
		alt = null,
		decorative = false,
		loading = 'lazy',
		fetchpriority = 'auto',
		decoding = 'async',
		showPremiumBadge = true,
		premiumLabel = 'Premium',
		class: className = '',
		badgeRingClass = 'ring-background',
		title
	}: Props = $props();

	let failedSrc = $state<string | null>(null);

	const metrics = $derived(getAvatarMetrics(size));
	const normalizedSrc = $derived.by(() => {
		const value = src?.trim();
		return value || null;
	});
	const displayName = $derived(name?.trim() ?? '');
	const initial = $derived(userAvatarInitial(displayName));
	const isDecorative = $derived(decorative || alt === '');
	const resolvedAlt = $derived(alt?.trim() || displayName);
	const accessibleLabel = $derived.by(() => {
		const parts = [resolvedAlt, premium ? premiumLabel.trim() : ''].filter(Boolean);
		return parts.join(', ') || undefined;
	});
	const hasAccessibleImageRole = $derived(!isDecorative && Boolean(accessibleLabel));
	const showImage = $derived(Boolean(normalizedSrc && failedSrc !== normalizedSrc));
	const showBadge = $derived(premium && showPremiumBadge);
	const outerStyle = $derived(
		`width: ${metrics.diameter}px; height: ${metrics.diameter}px;${premium ? ` padding: ${metrics.frameWidth}px;` : ''}`
	);
</script>

<span
	class={cn(
		'relative inline-flex shrink-0 rounded-full align-middle',
		premium ? (premiumLifetime ? 'bg-warning-400' : 'bg-success-700') : '',
		className
	)}
	style={outerStyle}
	role={hasAccessibleImageRole ? 'img' : undefined}
	aria-label={hasAccessibleImageRole ? accessibleLabel : undefined}
	{title}
>
	<span
		class={cn(
			'relative flex size-full items-center justify-center overflow-hidden rounded-full font-bold select-none',
			premium
				? premiumLifetime
					? 'bg-transparent text-warning-950'
					: 'bg-transparent text-white'
				: 'bg-primary/10 text-primary'
		)}
		style={`font-size: ${metrics.fallbackFontSize}px;`}
	>
		<span aria-hidden="true">{initial}</span>
		{#if showImage && normalizedSrc}
			<img
				src={normalizedSrc}
				alt=""
				width={metrics.diameter}
				height={metrics.diameter}
				{loading}
				{fetchpriority}
				{decoding}
				class="absolute inset-0 aspect-square size-full rounded-full object-cover"
				onerror={() => {
					failedSrc = normalizedSrc;
				}}
			/>
		{/if}
	</span>
	{#if showBadge}
		<span
			aria-hidden="true"
			title={premiumLabel}
			data-slot="avatar-premium-badge"
			data-premium-kind={premiumLifetime ? 'lifetime' : 'regular'}
			class={cn(
				'absolute -right-0.5 -bottom-0.5 z-10 flex items-center justify-center rounded-full leading-none font-bold ring-2 select-none',
				premiumLifetime ? 'bg-warning-400 text-warning-950' : 'bg-success-700 text-white',
				badgeRingClass
			)}
			style={`width: ${metrics.badgeSize}px; height: ${metrics.badgeSize}px; font-size: ${metrics.badgeFontSize}px;`}
		>
			{#if premiumLifetime}
				∞
			{:else}
				<Crown
					class="shrink-0"
					style={`width: ${Math.round(metrics.badgeSize * 0.66)}px; height: ${Math.round(metrics.badgeSize * 0.66)}px;`}
				/>
			{/if}
		</span>
	{/if}
	{#if isDecorative && premium && premiumLabel.trim()}
		<span class="sr-only">{premiumLabel}</span>
	{/if}
</span>
