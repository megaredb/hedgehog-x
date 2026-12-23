<script lang="ts">
	import MediaField from './MediaField.svelte';
	import adminStrings from '$lib/constants/strings-admin';

	interface Props {
		urlField: string;
		value?: string | null;
		label?: string;
		hint?: string;
		defaultFolder?: string;
		bookId?: string | null;
		volumeId?: string | null;
	}

	let {
		urlField,
		value = $bindable(null),
		label = adminStrings.videoFieldDefaultLabel,
		hint = adminStrings.r2VideoHint,
		defaultFolder = 'video',
		bookId = null,
		volumeId = null
	}: Props = $props();
</script>

<MediaField kind="video" {urlField} bind:value {label} {hint} {defaultFolder} {bookId} {volumeId} />
