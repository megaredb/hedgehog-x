<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import { ArrowUpRight, Eye } from '@lucide/svelte';
	import { adminStrings, strings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Switch } from '$lib/shared/ui/switch';
	import { BoostyIcon } from '$lib/shared/ui/brand-icons';
	import BoostySupportModal from '$lib/features/support/ui/BoostySupportModal.svelte';
	import type { SiteSupportState } from './site-page';

	let { support = $bindable<SiteSupportState>() }: { support: SiteSupportState } = $props();

	let boostyPreviewOpen = $state(false);
</script>

<Card class="gap-0 p-4">
	<div class="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
		<div class="flex min-w-0 items-start gap-2">
			<span
				class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-orange-500/10 text-orange-500"
			>
				<BoostyIcon size={16} />
			</span>
			<div>
				<p class="text-sm font-semibold">Boosty</p>
				<p class="text-xs text-muted-foreground">{adminStrings.siteBoostyDesc}</p>
			</div>
		</div>
		<div
			class="flex flex-col items-start gap-2 sm:shrink-0 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end sm:gap-x-4"
		>
			<label class="flex items-center gap-2 text-xs text-muted-foreground">
				{adminStrings.siteShowLabel}
				<Switch bind:checked={support.boostyEnabled} aria-label={adminStrings.siteShowBoostyAria} />
			</label>
			<label class="flex items-center gap-2 text-xs text-muted-foreground">
				{adminStrings.siteBroadcastVisibilityLabel}
				<Switch
					bind:checked={support.broadcastBoostyEnabled}
					aria-label={adminStrings.siteBroadcastBoostyAria}
				/>
			</label>
		</div>
	</div>
	<div class="grid gap-4 lg:grid-cols-[minmax(0,360px)_1fr]">
		<div>
			<div
				class="relative aspect-[1.586/1] w-full max-w-[20rem] overflow-hidden rounded-2xl bg-[image:var(--gradient-support-boosty)] p-4 text-white shadow-[0_14px_35px_rgba(241,95,44,0.28)] sm:p-5"
			>
				<div
					class="pointer-events-none absolute inset-0 [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:48px_48px] opacity-20"
				></div>
				<div
					class="pointer-events-none absolute top-[28%] left-[42%] h-1 w-1 rounded-full bg-white/50"
				></div>
				<div
					class="pointer-events-none absolute top-[62%] right-[27%] h-1.5 w-1.5 rounded-full bg-white/30"
				></div>

				<div class="relative flex items-start justify-between gap-3">
					<div class="flex min-w-0 items-center gap-2.5">
						<BoostyIcon size={30} />
						<input
							bind:value={support.boostyTitle}
							aria-label={adminStrings.siteBoostyCardTitleAria}
							maxlength={255}
							placeholder="Boosty"
							class="w-full min-w-0 rounded-md bg-transparent text-xl font-extrabold tracking-tight text-white outline-none placeholder:text-white/40 focus-visible:bg-white/10 sm:text-2xl"
						/>
					</div>
					<span
						class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/30 bg-white/20 text-white shadow-sm backdrop-blur-sm"
					>
						<ArrowUpRight class="h-5 w-5" />
					</span>
				</div>

				<div class="absolute inset-x-4 bottom-4 sm:inset-x-5 sm:bottom-5">
					<input
						bind:value={support.boostyCardLabel}
						aria-label={adminStrings.siteBoostyCardLabelAria}
						maxlength={120}
						placeholder={strings.support.boostyCardLabel}
						class="w-full rounded-md bg-transparent text-[10px] font-semibold tracking-[0.16em] text-white/70 uppercase outline-none placeholder:text-white/40 focus-visible:bg-white/10"
					/>
					<textarea
						bind:value={support.boostyDescription}
						aria-label={adminStrings.siteBoostyCardDescriptionAria}
						maxlength={1000}
						rows="2"
						placeholder={adminStrings.siteDescPlaceholder}
						class="mt-1 w-full resize-none rounded-md bg-transparent text-sm leading-snug font-semibold text-white/95 outline-none placeholder:text-white/40 focus-visible:bg-white/10"
					></textarea>
				</div>
			</div>
			<div class="mt-2 flex max-w-[20rem] flex-col items-center gap-2">
				<p class="text-center text-[11px] text-muted-foreground">
					{adminStrings.siteBoostyCardEditHint}
				</p>
				<Button
					type="button"
					variant="outline"
					size="sm"
					class="gap-1.5"
					onclick={() => (boostyPreviewOpen = true)}
				>
					<Eye class="h-3.5 w-3.5" />
					{adminStrings.previewBtn}
					<span class="sr-only"> Boosty</span>
				</Button>
			</div>
		</div>
		<div class="space-y-3">
			<div class="space-y-1.5">
				<Label for="boosty-url">{adminStrings.siteLinkFieldLabel}</Label>
				<Input id="boosty-url" type="url" bind:value={support.boostyUrl} maxlength={1024} />
			</div>
		</div>
	</div>
</Card>

<BoostySupportModal
	bind:open={boostyPreviewOpen}
	title={support.boostyTitle}
	description={support.boostyDescription}
	boostyUrl={support.boostyUrl}
/>
