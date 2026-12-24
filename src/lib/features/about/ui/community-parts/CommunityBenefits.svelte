<script lang="ts">
	import { Bell, MessageCircle, Sparkles } from '@lucide/svelte';
	import type { Component } from 'svelte';
	import { strings } from '$lib/shared/constants';
	import type { SiteBenefit, SiteBenefitIcon } from '$lib/shared/types';
	import { communityBenefitTone, enabledCommunityBenefits } from './community';

	let { benefits = [] }: { benefits?: SiteBenefit[] } = $props();

	const BENEFIT_ICONS: Record<SiteBenefitIcon, Component<{ class?: string }>> = {
		bell: Bell,
		message: MessageCircle,
		sparkles: Sparkles
	};

	const visibleBenefits = $derived(enabledCommunityBenefits(benefits));
</script>

{#if visibleBenefits.length > 0}
	<section class="rounded-2xl border border-border/60 bg-muted/20 p-6 sm:p-8">
		<h2 class="mb-6 text-center text-xl font-bold tracking-tight sm:text-left">
			{strings.community.whyJoinHeading}
		</h2>
		<div class="grid grid-cols-1 gap-6 sm:grid-cols-3">
			{#each visibleBenefits as benefit, benefitIndex (benefit.title + '-' + benefitIndex)}
				{@const IconComponent = BENEFIT_ICONS[benefit.icon] ?? Sparkles}
				<div class="flex flex-col items-center gap-3 text-center sm:items-start sm:text-left">
					<div
						class="flex h-12 w-12 items-center justify-center rounded-xl shadow-xs {communityBenefitTone(
							benefit.icon
						)}"
					>
						<IconComponent class="h-6 w-6" />
					</div>
					<div>
						<h3 class="text-base font-semibold text-foreground">{benefit.title}</h3>
						<p class="mt-1 text-xs leading-relaxed text-muted-foreground">
							{benefit.description}
						</p>
					</div>
				</div>
			{/each}
		</div>
	</section>
{/if}
