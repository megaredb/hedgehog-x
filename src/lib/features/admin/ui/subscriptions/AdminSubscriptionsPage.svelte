<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { adminTitle } from '$lib/shared/constants';
	import { strings } from '$lib/shared/constants';
	import { adminStrings } from '$lib/shared/constants';
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Switch } from '$lib/shared/ui/switch';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { Gift, Settings2, Wallet } from '@lucide/svelte';
	import type { AdminSubscriptionsPageData } from '$lib/server/admin-subscriptions-page';

	let { data }: { data: AdminSubscriptionsPageData } = $props();
	let priceValue = $state(untrack(() => data.price || 7));
	let priceScope = $state<'new' | 'all'>('new');
	let priceSubmitting = $state(false);
	let grantEnabled = $state(untrack(() => data.newUserGrant.enabled));
	let grantDays = $state(untrack(() => data.newUserGrant.days));
	let grantSubmitting = $state(false);
</script>

<svelte:head><title>{adminTitle(adminStrings.navSubscriptions)}</title></svelte:head>

<div class="space-y-6">
	<header>
		<h1 class="text-2xl font-bold tracking-tight">{adminStrings.navSubscriptions}</h1>
		<p class="mt-1 text-sm text-muted-foreground">
			{adminStrings.subsSubtitle}
		</p>
	</header>

	<Card class="border-border/60">
		<CardHeader class="pb-3">
			<CardTitle class="flex items-center gap-2 text-base">
				<Wallet class="h-4 w-4 text-primary" />
				{adminStrings.dayPriceTitle}
			</CardTitle>
			<CardDescription>
				{adminStrings.dayPriceDesc(data.price)}
			</CardDescription>
		</CardHeader>
		<CardContent>
			<form
				method="POST"
				action="?/setPrice"
				use:enhance={() => {
					priceSubmitting = true;
					return async ({ update }) => {
						await update();
						priceSubmitting = false;
					};
				}}
				class="space-y-4"
			>
				<div class="grid gap-3 sm:grid-cols-[180px_1fr] sm:items-end">
					<label class="space-y-1.5 text-xs font-medium">
						{adminStrings.newDayPriceLabel}
						<Input name="newPrice" type="number" min="1" max="100000" bind:value={priceValue} />
					</label>
					<div class="space-y-2">
						<p class="text-xs font-medium">{adminStrings.applyLabel}</p>
						<div class="flex flex-wrap gap-2">
							<label
								class="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs has-[:checked]:border-primary has-[:checked]:bg-primary/5"
							>
								<input type="radio" name="scope" value="new" bind:group={priceScope} />
								{adminStrings.scopeNewOnly}
							</label>
							<label
								class="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs has-[:checked]:border-primary has-[:checked]:bg-primary/5"
							>
								<input type="radio" name="scope" value="all" bind:group={priceScope} />
								{adminStrings.scopeAllActiveManual}
							</label>
						</div>
					</div>
				</div>
				<p class="text-[11px] text-muted-foreground">
					{adminStrings.scopeAllHint}
				</p>
				<Button type="submit" size="sm" disabled={priceSubmitting || priceValue < 1}>
					{priceSubmitting ? strings.common.saving : adminStrings.changePriceBtn}
				</Button>
			</form>
		</CardContent>
	</Card>

	<Card class="border-border/60">
		<CardHeader class="pb-3">
			<CardTitle class="flex items-center gap-2 text-base">
				<Gift class="h-4 w-4 text-emerald-500" />
				{adminStrings.newUsersSubTitle}
			</CardTitle>
			<CardDescription>{adminStrings.newUsersSubDesc}</CardDescription>
		</CardHeader>
		<CardContent>
			<form
				method="POST"
				action="?/setNewUserGrant"
				use:enhance={() => {
					grantSubmitting = true;
					return async ({ update }) => {
						await update();
						grantSubmitting = false;
					};
				}}
				class="space-y-4"
			>
				<input type="hidden" name="enabled" value={grantEnabled ? 'true' : 'false'} />
				<div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
					<label class="flex min-w-0 cursor-pointer items-start gap-3">
						<Switch bind:checked={grantEnabled} aria-label={adminStrings.grantNewUsersLabel} />
						<span class="text-sm font-medium">{adminStrings.grantNewUsersLabel}</span>
					</label>
					<label class="space-y-1 text-[11px] text-muted-foreground">
						<span>{adminStrings.howManyDaysLabel}</span>
						<Input
							name="days"
							type="number"
							min="1"
							max="36500"
							step="1"
							bind:value={grantDays}
							class="w-28"
						/>
					</label>
				</div>
				<Button type="submit" size="sm" disabled={grantSubmitting}>
					{grantSubmitting ? strings.common.saving : strings.common.save}
				</Button>
			</form>
		</CardContent>
	</Card>

	<Card class="border-border/60">
		<CardContent class="flex flex-wrap items-center justify-between gap-3 py-4 text-sm">
			<span class="text-muted-foreground">{adminStrings.tgDiscordSourcesDesc}</span>
			<Button href={resolve('/admin/users/integrations')} variant="outline" size="sm" class="gap-1">
				<Settings2 class="h-3.5 w-3.5" />
				{adminStrings.configureSourcesBtn}
			</Button>
		</CardContent>
	</Card>
</div>
