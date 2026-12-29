<script lang="ts">
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import ImageField from '$lib/features/admin/ui/content/ImageField.svelte';
	import type { AdminIllustration } from '$lib/features/admin/ui/content/types';
	import { adminStrings } from '$lib/shared/constants';

	interface Props {
		illustration?: AdminIllustration | null;
		volumeId: string;
		nextSortOrder: number;
	}

	let { illustration = null, volumeId, nextSortOrder }: Props = $props();
</script>

<div class="grid gap-3 sm:grid-cols-3">
	<div class="space-y-1.5 sm:col-span-2">
		<Label for="illustration-caption" class="text-xs">{adminStrings.illustrationCaptionLabel}</Label
		>
		<Input
			id="illustration-caption"
			name="caption"
			defaultValue={illustration?.caption ?? ''}
			maxlength={255}
			placeholder={adminStrings.illustrationCaptionPlaceholder}
		/>
	</div>
	<div class="space-y-1.5">
		<Label for="illustration-sort" class="text-xs">{adminStrings.illustrationSortLabel}</Label>
		<Input
			id="illustration-sort"
			name="sortOrder"
			type="number"
			min="0"
			defaultValue={illustration?.sortOrder ?? nextSortOrder}
			class="font-mono text-xs"
		/>
		<p class="text-[11px] text-muted-foreground">
			{adminStrings.illustrationSortHint}
		</p>
	</div>
</div>

<ImageField
	urlField="imageUrl"
	value={illustration?.imageUrl ?? null}
	blurhash={illustration?.blurhash}
	label={adminStrings.illustrationImageLabel}
	aspect="wide"
	hint={adminStrings.r2ImageHint}
	defaultFolder="illustrations"
	{volumeId}
/>
