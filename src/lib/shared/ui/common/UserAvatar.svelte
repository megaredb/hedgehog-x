<script lang="ts">
	import { cn } from '$lib/shared/lib/utils';
	import { userAvatarInitial } from '$lib/shared/lib/user-avatar';

	interface Props {
		src?: string | null;
		name?: string | null;
		premium?: boolean;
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

	const diameter = $derived.by(() => {
		if (!Number.isFinite(size)) return 40;
		return Math.max(16, Math.min(160, Math.round(size)));
	});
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
	const frameWidth = $derived(diameter >= 56 ? 3 : 2);
	const badgeSize = $derived(Math.max(12, Math.min(22, Math.round(diameter * 0.42))));
	const badgeFontSize = $derived(Math.max(9, Math.round(badgeSize * 0.7)));
	const fallbackFontSize = $derived(Math.max(10, Math.round(diameter * 0.4)));
	const outerStyle = $derived(
		`width: ${diameter}px; height: ${diameter}px;${premium ? ` padding: ${frameWidth}px;` : ''}`
	);
</script>

<span
	class={cn(
		'relative inline-flex shrink-0 rounded-full align-middle',
		premium ? 'bg-warning-400' : '',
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
			premium ? 'bg-transparent text-warning-950' : 'bg-primary/10 text-primary'
		)}
		style={`font-size: ${fallbackFontSize}px;`}
	>
		<span aria-hidden="true">{initial}</span>
		{#if showImage && normalizedSrc}
			<img
				src={normalizedSrc}
				alt=""
				width={diameter}
				height={diameter}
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
			class={cn(
				'absolute -right-0.5 -bottom-0.5 z-10 flex items-center justify-center rounded-full bg-warning-400 leading-none font-bold text-warning-950 ring-2 select-none',
				badgeRingClass
			)}
			style={`width: ${badgeSize}px; height: ${badgeSize}px; font-size: ${badgeFontSize}px;`}
		>
			∞
		</span>
	{/if}
	{#if isDecorative && premium && premiumLabel.trim()}
		<span class="sr-only">{premiumLabel}</span>
	{/if}
</span>
