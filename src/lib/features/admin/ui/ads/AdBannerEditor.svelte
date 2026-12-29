<script lang="ts">
	import { Link2 } from '@lucide/svelte';
	import type { CustomAdBanner } from '$lib/entities/ad';
	import { adminStrings } from '$lib/shared/constants';
	import { adBannerCardStyle } from './ads-helpers';
	import {
		AdBannerAccentPicker,
		AdBannerEditableText,
		AdBannerMediaField
	} from './ad-banner-parts';

	interface Props {
		banner: CustomAdBanner;
		height?: number;
		onPickMedia: (type: 'image' | 'video') => void;
	}

	let { banner, height = 180, onPickMedia }: Props = $props();
</script>

<div class="space-y-3">
	<div
		class="w-full overflow-hidden rounded-2xl border border-border/60 bg-card/60"
		style={adBannerCardStyle(height, banner.accentColor)}
	>
		<div class="flex flex-col gap-3 p-4">
			<div class="flex items-start gap-3">
				<AdBannerMediaField {banner} {onPickMedia} />

				<div class="min-w-0 flex-1 space-y-1">
					<div class="flex flex-wrap items-center gap-2">
						<span
							class="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
						>
							{adminStrings.adBannerBadge}
						</span>
						<span class="text-[11px] text-muted-foreground">{adminStrings.adBannerHideWithSub}</span
						>
					</div>
					<AdBannerEditableText
						field="title"
						value={banner.title}
						placeholder={adminStrings.adBannerTitlePlaceholder}
						tag="h3"
						class="text-base leading-snug font-bold text-foreground"
						onCommit={(next) => {
							banner.title = next;
						}}
					/>
					<AdBannerEditableText
						field="description"
						value={banner.description}
						placeholder={adminStrings.adBannerDescPlaceholder}
						tag="p"
						class="text-xs leading-relaxed text-muted-foreground"
						onCommit={(next) => {
							banner.description = next;
						}}
					/>
				</div>
			</div>

			<div class="flex flex-wrap items-center gap-2">
				<AdBannerEditableText
					field="ctaLabel"
					value={banner.ctaLabel}
					placeholder={adminStrings.adBannerCtaPlaceholder}
					class="inline-flex h-9 items-center justify-center rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground"
					onCommit={(next) => {
						banner.ctaLabel = next;
					}}
				/>
				<span class="inline-flex min-w-0 items-center gap-1 text-[11px] text-muted-foreground">
					<Link2 class="h-3 w-3 shrink-0" />
					<AdBannerEditableText
						field="targetUrl"
						value={banner.targetUrl}
						placeholder={adminStrings.adBannerUrlPlaceholder}
						class="max-w-full break-all"
						onCommit={(next) => {
							banner.targetUrl = next;
						}}
					/>
				</span>
			</div>

			<AdBannerAccentPicker bind:accentColor={banner.accentColor} />
		</div>
	</div>
	<p class="text-[11px] text-muted-foreground">
		{adminStrings.adBannerEditHint}
	</p>
</div>
