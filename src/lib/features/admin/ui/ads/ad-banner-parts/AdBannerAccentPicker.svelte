<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import {
		AD_BANNER_ACCENT_COLORS,
		adBannerAccentLabel,
		adBannerAccentSwatch
	} from '../ads-helpers';

	interface Props {
		accentColor?: string;
	}

	let { accentColor = $bindable('') }: Props = $props();

	const selectedColorLabel = $derived(adBannerAccentLabel(accentColor));
</script>

<div class="flex flex-wrap items-center gap-x-2 gap-y-1">
	<span class="text-[11px] text-muted-foreground">{adminStrings.adBannerBackgroundLabel}</span>
	<div class="flex flex-wrap items-center gap-1">
		{#each AD_BANNER_ACCENT_COLORS as color (color)}
			{@const isSelected = accentColor === color}
			{@const label = adBannerAccentLabel(color)}
			<button
				type="button"
				class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
				aria-label={label}
				aria-pressed={isSelected}
				title={label}
				onclick={(event) => {
					accentColor = color;
					notifyAutosave(event.currentTarget);
				}}
			>
				<span
					class="h-5 w-5 rounded-full border transition {isSelected
						? 'ring-2 ring-primary ring-offset-2 ring-offset-card'
						: 'border-border'}"
					style={adBannerAccentSwatch(color)}
				></span>
			</button>
		{/each}
	</div>
	<span class="text-[11px] font-medium text-foreground" aria-live="polite"
		>{selectedColorLabel}</span
	>
</div>
