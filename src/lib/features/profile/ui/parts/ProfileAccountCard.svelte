<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import { Check, Copy, Pencil } from '@lucide/svelte';
	import { CopyFeedback } from '$lib/features/client';
	import { Button } from '$lib/shared/ui/button';
	import { UserAvatar } from '$lib/shared/ui/common';
	import { strings } from '$lib/shared/constants';
	import { formatMoscowDateLong } from '$lib/shared/lib/utils';

	interface Props {
		user: { id: string; name: string; image?: string | null };
		registeredAt: string | null;
		premium: boolean;
		lastProviderLabel: string | null;
		editDisabled: boolean;
		onEdit: () => void;
	}

	let { user, registeredAt, premium, lastProviderLabel, editDisabled, onEdit }: Props = $props();
	const copyFeedback = new CopyFeedback();
</script>

<Card class="mt-8 gap-0 p-6">
	<div class="flex items-center gap-5">
		<UserAvatar
			src={user.image}
			name={user.name}
			{premium}
			size={80}
			loading="eager"
			fetchpriority="high"
			decorative
		/>
		<div class="min-w-0">
			<div class="flex flex-wrap items-center gap-2">
				<p class="truncate text-xl font-semibold">{user.name}</p>
				<Button
					size="sm"
					variant="outline"
					class="gap-1.5"
					onclick={onEdit}
					disabled={editDisabled}
				>
					<Pencil class="h-3.5 w-3.5" />
					{strings.common.edit}
				</Button>
			</div>
			{#if lastProviderLabel}
				<p class="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
					<span class="inline-block size-2 rounded-full bg-success-500"></span>
					{strings.profile.lastSignIn(lastProviderLabel)}
				</p>
			{/if}
		</div>
	</div>

	<dl class="mt-6 grid gap-3 text-sm sm:grid-cols-2">
		<div class="rounded-lg bg-muted/40 p-3">
			<dt class="text-xs tracking-wide text-muted-foreground uppercase">
				{strings.profile.userIdLabel}
			</dt>
			<dd
				class="mt-1 flex items-start justify-between gap-2 font-mono text-xs break-all text-foreground"
			>
				<span>{user.id}</span>
				<Button
					size="sm"
					variant="ghost"
					class="h-7 shrink-0 gap-1 px-2 text-xs"
					onclick={() => void copyFeedback.copy(user.id, 'user-id')}
					aria-label={copyFeedback.isCopied('user-id')
						? strings.profile.userIdCopied
						: strings.profile.copyUserId}
				>
					{#if copyFeedback.isCopied('user-id')}
						<Check class="h-3.5 w-3.5" aria-hidden="true" />
						{strings.profile.userIdCopied}
					{:else}
						<Copy class="h-3.5 w-3.5" aria-hidden="true" />
						{strings.profile.copyUserIdShort}
					{/if}
				</Button>
			</dd>
		</div>
		<div class="rounded-lg bg-muted/40 p-3">
			<dt class="text-xs tracking-wide text-muted-foreground uppercase">
				{strings.profile.registeredAtLabel}
			</dt>
			<dd class="mt-1 text-foreground">
				{#if registeredAt}
					<time datetime={registeredAt}>{formatMoscowDateLong(registeredAt)}</time>
				{:else}
					—
				{/if}
			</dd>
		</div>
	</dl>
</Card>
