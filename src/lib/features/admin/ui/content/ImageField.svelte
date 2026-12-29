<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import MediaField from '$lib/features/admin/ui/content/MediaField.svelte';

	interface Props {
		urlField: string;
		value?: string | null;
		blurhash?: string | null;
		label: string;
		hint?: string;
		aspect?: 'cover' | 'wide';
		defaultFolder?: string;
		bookId?: string | null;
		volumeId?: string | null;
	}

	let {
		urlField,
		value = $bindable(null),
		blurhash = null,
		label,
		hint = '',
		aspect = 'cover',
		defaultFolder = '',
		bookId = null,
		volumeId = null
	}: Props = $props();
</script>

<MediaField
	kind="image"
	{urlField}
	bind:value
	{blurhash}
	{label}
	{hint}
	{aspect}
	{defaultFolder}
	{bookId}
	{volumeId}
/>
