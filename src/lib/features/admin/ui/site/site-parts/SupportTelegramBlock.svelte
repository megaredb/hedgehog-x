<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import { adminStrings } from '$lib/shared/constants';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Switch } from '$lib/shared/ui/switch';
	import { TelegramIcon } from '$lib/shared/ui/brand-icons';
	import TelegramWalletCard from '$lib/features/support/ui/TelegramWalletCard.svelte';
	import SupportCardModal from '$lib/features/support/ui/SupportCardModal.svelte';
	import {
		buildTelegramPreview,
		createEmptySitePreview,
		type SitePreviewData,
		type SiteSupportState
	} from './site-page';

	let { support = $bindable<SiteSupportState>() }: { support: SiteSupportState } = $props();

	let preview = $state<SitePreviewData>(createEmptySitePreview());
	let previewOpen = $state(false);

	function openTelegramPreview() {
		preview = buildTelegramPreview(support.telegramWalletAddress);
		previewOpen = true;
	}
</script>

<Card class="gap-0 p-4">
	<div class="mb-4 flex items-start justify-between gap-3">
		<div class="flex min-w-0 items-start gap-2">
			<span
				class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-info-500/10 text-info-500"
				><TelegramIcon size={16} /></span
			>
			<div>
				<p class="text-sm font-semibold">Telegram</p>
				<p class="text-xs text-muted-foreground">
					{adminStrings.siteTgWalletDesc}
				</p>
			</div>
		</div>
		<label class="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
			{adminStrings.siteShowLabel}
			<Switch
				bind:checked={support.telegramWalletEnabled}
				aria-label={adminStrings.siteShowTgWalletAria}
			/>
		</label>
	</div>
	<div class="grid gap-4 lg:grid-cols-[minmax(0,360px)_1fr]">
		<div>
			<button
				type="button"
				class="block w-full max-w-[20rem] text-left transition hover:brightness-105"
				onclick={openTelegramPreview}
			>
				<TelegramWalletCard />
				<span class="sr-only">{adminStrings.siteOpenTgPreviewAria}</span>
			</button>
			<p class="mt-2 max-w-[20rem] text-center text-[11px] text-muted-foreground">
				{adminStrings.siteClickCardPreviewHint}
			</p>
		</div>
		<div class="space-y-3">
			<div class="space-y-1.5">
				<Label for="telegram-wallet-address">{adminStrings.siteWalletAddressLabel}</Label>
				<Input
					id="telegram-wallet-address"
					bind:value={support.telegramWalletAddress}
					maxlength={255}
					placeholder="UQ..."
				/>
			</div>
		</div>
	</div>
</Card>

<SupportCardModal bind:open={previewOpen} {...preview} />
