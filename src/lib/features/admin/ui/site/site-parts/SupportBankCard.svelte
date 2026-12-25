<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import { CreditCard, Eye, Link2, Trash2 } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import { formatCardNumber, type SiteBankCard } from '$lib/shared/types';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Switch } from '$lib/shared/ui/switch';
	import SupportCardModal from '$lib/features/support/ui/SupportCardModal.svelte';
	import SiteColorField from './SiteColorField.svelte';
	import { buildBankPreview, createEmptySitePreview, type SitePreviewData } from './site-page';

	let {
		card = $bindable<SiteBankCard>(),
		index,
		onRemove
	}: { card: SiteBankCard; index: number; onRemove: () => void } = $props();

	let preview = $state<SitePreviewData>(createEmptySitePreview());
	let previewOpen = $state(false);

	function openBankPreview() {
		preview = buildBankPreview(card);
		previewOpen = true;
	}
</script>

<Card class="gap-0 p-4">
	<div class="mb-4 flex items-start justify-between gap-3">
		<div class="flex min-w-0 items-start gap-2">
			<span
				class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
				><CreditCard size={16} /></span
			>
			<div>
				<p class="text-sm font-semibold">{adminStrings.siteBankCardTitle}</p>
				<p class="text-xs text-muted-foreground">
					{adminStrings.siteBankCardDesc}
				</p>
			</div>
		</div>
		<div class="flex shrink-0 items-center gap-2">
			<label class="flex items-center gap-2 text-xs text-muted-foreground">
				{adminStrings.siteShowLabel}
				<Switch bind:checked={card.enabled} aria-label={adminStrings.siteShowCardAria} />
			</label>
			<Button
				type="button"
				variant="ghost"
				size="icon"
				class="text-muted-foreground hover:text-destructive"
				onclick={(event) => {
					onRemove();
					notifyAutosave(event.currentTarget as Element);
				}}
				aria-label={adminStrings.siteDeleteCardAria}
			>
				<Trash2 class="h-4 w-4" />
			</Button>
		</div>
	</div>
	<div class="grid gap-4 lg:grid-cols-[minmax(0,320px)_1fr]">
		<div>
			<div
				class="relative aspect-[1.586/1] w-full max-w-[20rem] overflow-hidden rounded-2xl p-5 text-white shadow-lg"
				style={`background: linear-gradient(135deg, ${card.colorFrom || '#0f172a'}, ${card.colorMid || card.colorTo || '#1e3a8a'} 55%, ${card.colorTo || '#312e81'})`}
			>
				<div class="relative flex items-start justify-between gap-3">
					<input
						bind:value={card.brand}
						placeholder={adminStrings.siteCardBrandPlaceholder}
						aria-label={adminStrings.siteCardBrandAria}
						maxlength={120}
						class="min-w-0 bg-transparent text-sm font-extrabold tracking-[0.12em] text-white outline-none placeholder:text-white/40"
					/>
					<CreditCard class="h-5 w-5 text-white/60" />
				</div>
				<div class="absolute inset-x-5 bottom-5">
					<input
						bind:value={card.label}
						placeholder={adminStrings.siteCardBankPlaceholder}
						aria-label={adminStrings.siteCardBankAria}
						maxlength={120}
						class="w-full bg-transparent text-[10px] font-semibold tracking-[0.16em] text-white/65 uppercase outline-none placeholder:text-white/40"
					/>
					<input
						value={card.number}
						oninput={(event) => {
							const formatted = formatCardNumber(event.currentTarget.value);
							event.currentTarget.value = formatted;
							card.number = formatted;
						}}
						placeholder="0000 0000 0000 0000"
						aria-label={adminStrings.siteCardNumberAria}
						maxlength={64}
						class="mt-1 w-full bg-transparent font-mono text-lg tracking-[0.12em] text-white outline-none placeholder:text-white/35 sm:text-xl"
					/>
				</div>
			</div>
			<div class="mt-2 flex max-w-[20rem] justify-center">
				<Button type="button" variant="outline" size="sm" class="gap-1.5" onclick={openBankPreview}>
					<Eye class="h-3.5 w-3.5" />
					{adminStrings.previewBtn}
					<span class="sr-only"> {adminStrings.siteBankCardTitle}</span>
				</Button>
			</div>
		</div>
		<div class="space-y-3">
			<div class="space-y-1.5">
				<Label for="card-pay-{index}" class="flex items-center gap-1.5">
					<Link2 class="h-3.5 w-3.5" />
					{adminStrings.siteCardPayUrlLabel}
				</Label>
				<Input
					id="card-pay-{index}"
					type="url"
					bind:value={card.payUrl}
					maxlength={1024}
					placeholder="https://..."
				/>
			</div>
			<div class="grid grid-cols-3 gap-2">
				<SiteColorField
					label={adminStrings.siteColor1}
					ariaLabel={adminStrings.siteColor1Aria}
					bind:value={card.colorFrom}
				/>
				<SiteColorField
					label={adminStrings.siteColor2}
					ariaLabel={adminStrings.siteColor2Aria}
					bind:value={card.colorMid}
				/>
				<SiteColorField
					label={adminStrings.siteColor3}
					ariaLabel={adminStrings.siteColor3Aria}
					bind:value={card.colorTo}
				/>
			</div>
		</div>
	</div>
</Card>

<SupportCardModal bind:open={previewOpen} {...preview} />
