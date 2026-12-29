<script lang="ts">
	import { Button } from '$lib/shared/ui/button';
	import { FolderOpen } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';

	interface Props {
		hasAudio: boolean;
		id?: string;
		invalid?: boolean;
		describedBy?: string;
		onclick: () => void;
	}

	let { hasAudio, id, invalid = false, describedBy, onclick }: Props = $props();
</script>

<Button
	{id}
	type="button"
	size="sm"
	variant="outline"
	class="gap-1.5"
	aria-invalid={invalid ? true : undefined}
	aria-describedby={invalid ? describedBy : undefined}
	{onclick}
>
	<FolderOpen class="h-3.5 w-3.5" />
	{hasAudio ? adminStrings.chapterReplaceAudioR2 : adminStrings.chapterSelectAudioR2}
</Button>
