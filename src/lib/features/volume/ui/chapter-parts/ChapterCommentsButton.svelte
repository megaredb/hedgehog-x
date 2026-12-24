<script lang="ts">
	import { MessageSquare } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';

	interface Props {
		disabled: boolean;
		chapterTitle: string;
		onclick: (e: MouseEvent) => void;
	}
	let { disabled, chapterTitle, onclick }: Props = $props();
</script>

<Button
	variant="ghost"
	size="icon"
	{disabled}
	class="h-11 w-11 text-muted-foreground hover:text-foreground sm:h-8 sm:w-8"
	{onclick}
	title={strings.volume.chapterCommentsTitle}
	aria-label={strings.volume.chapterCommentsAria(chapterTitle)}
>
	<MessageSquare class="h-4 w-4" />
</Button>
