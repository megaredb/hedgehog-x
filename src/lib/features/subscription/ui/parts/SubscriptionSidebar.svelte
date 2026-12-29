<script lang="ts">
	import { resolve } from '$app/paths';
	import { ArrowUpRight, Gift, MessageCircle, ShieldCheck } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { DiscordIcon, TelegramIcon } from '$lib/shared/ui/brand-icons';
	import { strings } from '$lib/shared/constants';
	import type { SubscriptionAccountView } from './subscriptionView';

	interface Props {
		telegram: SubscriptionAccountView | null;
		discord: SubscriptionAccountView | null;
		boostyBlogUrl: string;
	}

	let { telegram, discord, boostyBlogUrl }: Props = $props();
</script>

<Card class="border-border/60">
	<CardHeader class="pb-3">
		<CardTitle class="flex items-center gap-2 text-sm">
			<ShieldCheck class="h-4 w-4 text-success-500" />{strings.subscription.yourAccountsTitle}
		</CardTitle>
	</CardHeader>
	<CardContent class="space-y-2 text-xs">
		<div class="flex items-center justify-between gap-2">
			<span class="flex items-center gap-1.5">
				<TelegramIcon class="h-3.5 w-3.5 text-info-500" decorative />Telegram</span
			>
			<span class="text-muted-foreground">
				{telegram
					? '@' + (telegram.username ?? telegram.accountId)
					: strings.subscription.notLinkedLower}
			</span>
		</div>
		<div class="flex items-center justify-between gap-2">
			<span class="flex items-center gap-1.5">
				<DiscordIcon class="h-3.5 w-3.5 text-violet-500" decorative />Discord</span
			>
			<span class="text-muted-foreground">
				{discord ? (discord.username ?? discord.accountId) : strings.subscription.notLinkedLower}
			</span>
		</div>
		<Button href={resolve('/profile')} variant="outline" size="sm" class="mt-1 w-full">
			{strings.subscription.profileAndLinkingBtn}
		</Button>
	</CardContent>
</Card>

<Card class="border-border/60">
	<CardHeader class="pb-3">
		<CardTitle class="text-sm">{strings.subscription.ourChannelsTitle}</CardTitle>
	</CardHeader>
	<CardContent class="space-y-2 text-xs">
		<a
			class="flex items-center justify-between gap-2 rounded-md px-1 py-1 hover:bg-muted"
			href="https://t.me/hedgehogincoverlord"
			target="_blank"
			rel="noreferrer"
		>
			<span class="flex items-center gap-1.5">
				<TelegramIcon class="h-3.5 w-3.5 text-info-500" decorative />HEDGEHOG.INC</span
			>
			<ArrowUpRight class="h-3 w-3 text-muted-foreground" />
		</a>
		<a
			class="flex items-center justify-between gap-2 rounded-md px-1 py-1 hover:bg-muted"
			href="https://t.me/Mushoku_Tensei_AudioBook"
			target="_blank"
			rel="noreferrer"
		>
			<span class="flex items-center gap-1.5">
				<TelegramIcon class="h-3.5 w-3.5 text-info-500" decorative />Mushoku Tensei</span
			>
			<ArrowUpRight class="h-3 w-3 text-muted-foreground" />
		</a>
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<a
			class="flex w-full items-center justify-between gap-2 rounded-md px-1 py-1 hover:bg-muted"
			href={boostyBlogUrl}
			target="_blank"
			rel="noopener noreferrer"
		>
			<span class="flex items-center gap-1.5">
				<Gift class="h-3.5 w-3.5 text-orange-500" />Boosty</span
			>
			<ArrowUpRight class="h-3 w-3 text-muted-foreground" />
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	</CardContent>
</Card>

<Card class="border-border/60">
	<CardContent class="space-y-2 p-4 text-xs">
		<p class="flex items-center gap-1.5 font-semibold">
			<MessageCircle class="h-4 w-4 text-primary" />{strings.subscription.needHelpTitle}
		</p>
		<p class="text-muted-foreground">
			{strings.subscription.needHelpDesc}
		</p>
		<Button
			href="https://t.me/hedgehogincoverlord"
			target="_blank"
			rel="noreferrer"
			size="sm"
			class="w-full gap-1"
		>
			{strings.subscription.writeTelegramBtn}<ArrowUpRight class="h-3.5 w-3.5" />
		</Button>
	</CardContent>
</Card>

<p class="text-xs leading-relaxed text-muted-foreground">
	{strings.subscription.accountBindingUserFootnote}
</p>
