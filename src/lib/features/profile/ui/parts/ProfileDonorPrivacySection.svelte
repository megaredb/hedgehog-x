<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import { Trophy } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { Switch } from '$lib/shared/ui/switch';
	import { strings } from '$lib/shared/constants';

	interface Props {
		showInDonorsList: boolean;
		anonymousInDonorsList: boolean;
		showDonationAmount: boolean;
		saving: boolean;
		online: boolean;
		status: { kind: 'success' | 'error'; text: string } | null;
		onChange: (
			showInList: boolean,
			showAmount: boolean,
			anonymous: boolean
		) => void | Promise<void>;
	}

	let {
		showInDonorsList,
		anonymousInDonorsList,
		showDonationAmount,
		saving,
		online,
		status,
		onChange
	}: Props = $props();
</script>

<Card id="donor-privacy" class="mt-8 gap-0 p-6">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex items-center gap-2">
			<Trophy class="size-5 text-warning-500" />
			<h2 class="text-lg font-bold tracking-tight">{strings.profile.donorPrivacyHeading}</h2>
		</div>
		<a href={resolve('/donors')} class="text-xs font-medium text-primary hover:underline">
			{strings.profile.openDonorsLink}
		</a>
	</div>
	<p class="mt-1 text-sm text-muted-foreground">
		{strings.profile.donorPrivacySubtitle}
	</p>

	<div class="mt-4 space-y-3">
		<div
			class="flex items-center justify-between gap-4 rounded-xl border border-border/50 bg-muted/20 p-3.5"
		>
			<div class="min-w-0">
				<p class="text-sm font-medium text-foreground">{strings.profile.showInDonorsLabel}</p>
				<p class="text-xs text-muted-foreground">
					{strings.profile.showInDonorsDesc}
				</p>
			</div>
			<Switch
				checked={showInDonorsList}
				disabled={saving || !online || anonymousInDonorsList}
				onCheckedChange={(checked) =>
					void onChange(checked, checked ? showDonationAmount : false, false)}
				aria-label={strings.profile.showInDonorsLabel}
			/>
		</div>

		<div
			class="flex items-center justify-between gap-4 rounded-xl border border-border/50 bg-muted/20 p-3.5 {anonymousInDonorsList
				? 'border-success-500/40 bg-success-500/5'
				: ''}"
		>
			<div class="min-w-0">
				<p class="text-sm font-medium text-foreground">
					{strings.profile.anonymousInDonorsLabel}
				</p>
				<p class="text-xs text-muted-foreground">
					{strings.profile.anonymousInDonorsDesc}
				</p>
			</div>
			<Switch
				checked={anonymousInDonorsList}
				disabled={saving || !online}
				onCheckedChange={(checked) => void onChange(false, false, checked)}
				aria-label={strings.profile.anonymousInDonorsLabel}
			/>
		</div>

		<div
			class="flex items-center justify-between gap-4 rounded-xl border border-border/50 bg-muted/20 p-3.5 {showInDonorsList &&
			!anonymousInDonorsList
				? ''
				: 'opacity-50'}"
		>
			<div class="min-w-0">
				<p class="text-sm font-medium text-foreground">{strings.profile.showAmountLabel}</p>
				<p class="text-xs text-muted-foreground">
					{strings.profile.showAmountDesc}
				</p>
			</div>
			<Switch
				checked={showDonationAmount}
				disabled={saving || !online || !showInDonorsList || anonymousInDonorsList}
				onCheckedChange={(checked) => void onChange(showInDonorsList, checked, false)}
				aria-label={strings.profile.showAmountLabel}
			/>
		</div>
	</div>

	{#if status}
		<p
			class="mt-3 text-xs {status.kind === 'error'
				? 'text-destructive'
				: 'text-success-600 dark:text-success-400'}"
			role={status.kind === 'error' ? 'alert' : 'status'}
		>
			{status.text}
		</p>
	{/if}
</Card>
