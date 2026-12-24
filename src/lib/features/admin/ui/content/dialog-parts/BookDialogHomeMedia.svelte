<script lang="ts">
	import ImageField from '$lib/features/admin/ui/content/ImageField.svelte';
	import VideoField from '$lib/features/admin/ui/content/VideoField.svelte';
	import HomeMediaPositionEditor from '$lib/features/admin/ui/content/HomeMediaPositionEditor.svelte';
	import type { AdminBook } from '$lib/features/admin/ui/content/types';
	import { adminStrings } from '$lib/shared/constants';

	interface Props {
		book?: AdminBook | null;
	}

	let { book = null }: Props = $props();
</script>

<div class="space-y-3 rounded-xl border border-border/50 bg-muted/20 p-3">
	<div>
		<p class="text-xs font-semibold">{adminStrings.bookHomeSectionTitle}</p>
		<p class="mt-0.5 text-[11px] text-muted-foreground">
			{adminStrings.bookHomeSectionDesc}
		</p>
	</div>
	<ImageField
		urlField="homeImageUrl"
		value={book?.homeImageUrl ?? null}
		label={adminStrings.bookHomeImageLabel}
		aspect="wide"
		hint={adminStrings.bookHomeImageHint}
		defaultFolder="home"
		bookId={book?.id ?? null}
	/>
	<VideoField
		urlField="homeVideoUrl"
		value={book?.homeVideoUrl ?? null}
		label={adminStrings.bookHomeVideoLabel}
		hint={adminStrings.bookHomeVideoHint}
		defaultFolder="home"
		bookId={book?.id ?? null}
	/>

	<HomeMediaPositionEditor
		imageUrl={book?.homeImageUrl ?? null}
		videoUrl={book?.homeVideoUrl ?? null}
		imagePortraitX={book?.homeImagePortraitX ?? 50}
		imagePortraitY={book?.homeImagePortraitY ?? 50}
		imageLandscapeX={book?.homeImageLandscapeX ?? 50}
		imageLandscapeY={book?.homeImageLandscapeY ?? 50}
		videoPortraitX={book?.homeVideoPortraitX ?? 50}
		videoPortraitY={book?.homeVideoPortraitY ?? 50}
		videoLandscapeX={book?.homeVideoLandscapeX ?? 50}
		videoLandscapeY={book?.homeVideoLandscapeY ?? 50}
	/>
</div>
