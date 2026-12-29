<script lang="ts">
	import { enhance } from '$app/forms';
	import { Bell } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import type { SubscriptionPriceNoticeView } from './subscriptionView';

	interface Props {
		notices: readonly SubscriptionPriceNoticeView[];
	}

	let { notices }: Props = $props();
</script>

{#if notices.length > 0}
	<div class="space-y-2">
		{#each notices as notice (notice.id)}
			<div
				class="flex flex-col gap-3 rounded-xl border border-warning-500/30 bg-warning-500/10 p-3 text-sm text-warning-900 sm:flex-row sm:items-center sm:justify-between dark:text-warning-100"
			>
				<div class="flex gap-2">
					<Bell class="mt-0.5 h-4 w-4 shrink-0" />
					<div>
						<p class="font-semibold">
							{strings.subscription.priceChangedTitle(notice.oldPrice, notice.newPrice)}
						</p>
						<p class="mt-1 text-xs opacity-90">
							{notice.scope === 'all'
								? strings.subscription.priceChangedAllScope
								: strings.subscription.priceChangedNewScope}
						</p>
					</div>
				</div>
				<form method="POST" action="?/dismissNotice" use:enhance>
					<input type="hidden" name="noticeId" value={notice.id} />
					<Button
						type="submit"
						variant="ghost"
						size="sm"
						class="shrink-0 text-warning-900 hover:bg-warning-500/10 dark:text-warning-100"
						>{strings.common.close}</Button
					>
				</form>
			</div>
		{/each}
	</div>
{/if}
