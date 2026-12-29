<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { adminStrings, strings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { Input } from '$lib/shared/ui/input';
	import { Switch } from '$lib/shared/ui/switch';
	import { Gift } from '@lucide/svelte';
	import { NEW_USER_GRANT_MAX_DAYS, NEW_USER_GRANT_MIN_DAYS } from './subscriptions';

	let { enabled, days }: { enabled: boolean; days: number } = $props();

	let grantEnabled = $state(untrack(() => enabled));
	let grantDays = $state(untrack(() => days));
	let grantSubmitting = $state(false);
</script>

<Card class="border-border/60">
	<CardHeader class="pb-3">
		<CardTitle class="flex items-center gap-2 text-base">
			<Gift class="h-4 w-4 text-success-500" />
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
						min={NEW_USER_GRANT_MIN_DAYS}
						max={NEW_USER_GRANT_MAX_DAYS}
						step="1"
						bind:value={grantDays}
						class="w-28"
					/>
				</label>
			</div>
			<Button type="submit" size="sm" loading={grantSubmitting} disabled={grantSubmitting}>
				{grantSubmitting ? strings.common.saving : strings.common.save}
			</Button>
		</form>
	</CardContent>
</Card>
