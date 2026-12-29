<script lang="ts">
	import { resolve } from '$app/paths';
	import { ArrowUpRight, Crown, Heart } from '@lucide/svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent } from '$lib/shared/ui/card';
	import { strings } from '$lib/shared/constants';
	import SubscriptionPerkGrid from './SubscriptionPerkGrid.svelte';

	interface Props {
		price: number;
		boostyBlogUrl: string;
	}

	let { price, boostyBlogUrl }: Props = $props();
</script>

<header class="max-w-3xl">
	<Badge variant="outline" class="mb-3 gap-1.5">
		<Crown class="h-3.5 w-3.5" />
		{strings.subscription.premiumBadge}
	</Badge>
	<h1 class="type-page-title">
		{strings.subscription.guestTitle}
	</h1>
	<p class="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
		{strings.subscription.guestIntro}
	</p>
</header>

<Card class="overflow-hidden border-border/60">
	<CardContent class="grid gap-6 p-5 sm:p-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
		<div>
			<div class="flex flex-wrap items-center gap-2">
				<span
					class="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-primary uppercase"
				>
					<Crown class="h-4 w-4" />
					{strings.subscription.premiumBadge}
				</span>
				<Badge variant="outline" class="text-xs">{strings.subscription.pricePerDay(price)}</Badge>
			</div>
			<h2 class="type-section-title mt-2">
				{strings.subscription.guestHeroTitle}
			</h2>
			<p class="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
				{strings.subscription.guestHeroDesc}
			</p>
		</div>
		<div class="flex flex-col gap-2 sm:flex-row md:flex-col">
			<Button
				size="lg"
				class="gap-2"
				href={`${resolve('/auth')}?from=${encodeURIComponent('/subscription')}`}
			>
				{strings.subscription.signInAndSubscribe}
				<ArrowUpRight class="h-4 w-4" />
			</Button>
			<Button variant="outline" size="lg" href={boostyBlogUrl} target="_blank" rel="noreferrer">
				{strings.subscription.openBoosty}
			</Button>
		</div>
	</CardContent>
</Card>

<section>
	<div class="mb-3 flex flex-wrap items-end justify-between gap-2">
		<div>
			<h2 class="type-section-title">
				{strings.subscription.whatsIncludedTitle}
			</h2>
			<p class="text-xs text-muted-foreground">{strings.subscription.whatsIncludedDesc}</p>
		</div>
		<span class="text-xs text-muted-foreground">{strings.subscription.whatsIncludedCount}</span>
	</div>
	<div class="flex flex-wrap gap-3">
		<SubscriptionPerkGrid />
	</div>
</section>

<Card class="border-border/60">
	<CardContent class="grid gap-5 p-5 sm:p-6 md:grid-cols-2">
		<div>
			<h2 class="text-sm font-bold">{strings.subscription.howToGetAccessTitle}</h2>
			<ol class="mt-3 space-y-2 text-xs leading-relaxed text-muted-foreground">
				<li class="flex gap-2">
					<span class="text-foreground">1.</span>
					{strings.subscription.howToStep1}
				</li>
				<li class="flex gap-2">
					<span class="text-foreground">2.</span>
					{strings.subscription.howToStep2(price)}
				</li>
				<li class="flex gap-2">
					<span class="text-foreground">3.</span>
					{strings.subscription.howToStep3}
				</li>
			</ol>
		</div>
		<div class="rounded-xl border border-border/50 bg-muted/20 p-4">
			<p class="text-xs font-semibold">{strings.subscription.oneTimeDonationTitle}</p>
			<p class="mt-1 text-xs leading-relaxed text-muted-foreground">
				{strings.subscription.oneTimeDonationGuestDesc(price)}
			</p>
			<Button href={resolve('/support')} variant="outline" size="sm" class="mt-3 gap-1">
				{strings.subscription.supportProjectBtn}
				<Heart class="h-3.5 w-3.5" />
			</Button>
		</div>
	</CardContent>
</Card>

<p class="text-xs text-muted-foreground">
	{strings.subscription.accountBindingFootnote}
</p>
