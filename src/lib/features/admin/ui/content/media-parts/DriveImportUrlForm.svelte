<script lang="ts">
	import { CloudDownload, Loader } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { adminStrings } from '$lib/shared/constants';

	interface Props {
		url?: string;
		loading: boolean;
		busy: boolean;
		onLoad: () => void;
	}

	let { url = $bindable(''), loading, busy, onLoad }: Props = $props();
</script>

<form
	class="flex flex-col gap-2 sm:flex-row sm:items-end"
	onsubmit={(event) => {
		event.preventDefault();
		onLoad();
	}}
>
	<div class="min-w-0 flex-1 space-y-1.5">
		<Label for="drive-import-url" class="text-xs">{adminStrings.driveImportUrlLabel}</Label>
		<Input
			id="drive-import-url"
			bind:value={url}
			placeholder={adminStrings.driveImportUrlPlaceholder}
			disabled={loading || busy}
			autocomplete="off"
		/>
	</div>
	<Button
		type="submit"
		size="sm"
		class="gap-1.5"
		loading={loading || busy}
		disabled={loading || busy || !url.trim()}
	>
		{#if loading}
			<Loader class="h-3.5 w-3.5 animate-spin" />
		{:else}
			<CloudDownload class="h-3.5 w-3.5" />
		{/if}
		{loading ? adminStrings.driveImportLoading : adminStrings.driveImportLoad}
	</Button>
</form>
