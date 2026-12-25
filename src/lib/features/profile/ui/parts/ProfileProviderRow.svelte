<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import { Link2Off, Plus } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import {
		providerAvatar,
		providerDisplayName,
		providerUsername,
		type AuthProvider,
		type SessionUser
	} from '$lib/features/auth/providers';
	import { getProviderActionState, type ProviderLinkInfo } from './profile-providers';

	interface Props {
		provider: AuthProvider;
		user: SessionUser;
		link: ProviderLinkInfo;
		online: boolean;
		pending: boolean;
		onLink: (providerId: string) => void;
		onUnlink: (providerId: string) => void;
	}

	let { provider, user, link, online, pending, onLink, onUnlink }: Props = $props();

	const Icon = $derived(provider.icon);
	const avatar = $derived(providerAvatar(provider.id, user));
	const username = $derived(providerUsername(provider.id, user));
	const displayName = $derived(providerDisplayName(provider.id, user));
	const action = $derived(
		getProviderActionState({
			online,
			pending,
			link,
			labels: {
				unavailableOffline: strings.profile.unavailableOffline,
				cannotUnlinkLast: strings.profile.cannotUnlinkLast,
				unlinkBtn: strings.profile.unlinkBtn,
				linkBtn: strings.profile.linkBtn
			}
		})
	);
</script>

<Card data-provider-id={provider.id} class="flex-row items-center justify-between gap-4 p-4">
	<div class="flex min-w-0 items-center gap-3">
		<!-- Platform avatar if linked, otherwise brand icon -->
		{#if link.linked && avatar}
			<div class="h-11 w-11 shrink-0 overflow-hidden rounded-full border border-border/60">
				<img src={avatar} alt={provider.label} class="h-11 w-11 object-cover" />
			</div>
		{:else if link.linked && username}
			<!-- Fallback: first letter of username -->
			<div
				class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted/60 font-semibold text-muted-foreground"
			>
				{username.charAt(0).toUpperCase()}
			</div>
		{:else}
			<div
				class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted/60 text-muted-foreground"
			>
				<Icon class="size-5" style="color: {provider.brandColor};" />
			</div>
		{/if}
		<div class="min-w-0">
			<p class="font-medium">{provider.label}</p>
			<p class="text-xs text-muted-foreground">
				{#if link.linked}
					{#if username}
						<span class="block sm:inline">@{username}</span>
						{#if link.accountId}
							<span class="mx-1 hidden sm:inline">·</span>
							<span class="block sm:inline">ID {link.accountId}</span>
						{/if}
					{:else if displayName}
						<span class="block sm:inline">{displayName}</span>
						{#if link.accountId}
							<span class="mx-1 hidden sm:inline">·</span>
							<span class="block sm:inline">ID {link.accountId}</span>
						{/if}
					{:else if link.accountId}
						<span>ID {link.accountId}</span>
					{/if}
				{:else}
					{provider.description}
				{/if}
			</p>
		</div>
	</div>

	{#if link.linked}
		<Button
			variant="outline"
			disabled={action.disabled}
			title={action.title}
			onclick={() => onUnlink(provider.id)}
		>
			<Link2Off class="size-4" />
			{strings.profile.unlinkBtn}
		</Button>
	{:else}
		<Button disabled={action.disabled} title={action.title} onclick={() => onLink(provider.id)}>
			<Plus class="size-4" />
			{strings.profile.linkBtn}
		</Button>
	{/if}
</Card>
