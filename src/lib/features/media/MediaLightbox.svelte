<script lang="ts">
	import { ImageLightbox } from '$lib/shared/ui/lightbox';
	import { getImageUrlCandidates } from '$lib/shared/lib/utils';
	import { reportUnavailableMedia } from '$lib/shared/lib/media-error-reporter';

	interface Props {
		open: boolean;
		src: string;
		alt?: string;
		caption?: string | null;
	}

	let { open = $bindable(false), src, alt, caption = null }: Props = $props();

	function handleError(error: { originalUrl: string; attemptedUrls: string[] }) {
		reportUnavailableMedia({
			kind: 'image',
			originalUrl: error.originalUrl,
			attemptedUrls: error.attemptedUrls,
			reason: 'Изображение не загрузилось в полноэкранном просмотре'
		});
	}
</script>

<ImageLightbox
	bind:open
	{src}
	{alt}
	{caption}
	getCandidates={getImageUrlCandidates}
	onError={handleError}
/>
