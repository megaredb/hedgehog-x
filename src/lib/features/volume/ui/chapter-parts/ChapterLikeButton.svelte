<script lang="ts">
	import { Heart } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { formatStatNumber } from '$lib/shared/lib/utils';
	import { strings } from '$lib/shared/constants';

	interface Props {
		liked: boolean;
		count: number;
		disabled: boolean;
		chapterTitle: string;
		onclick: (e: MouseEvent) => void;
	}
	let { liked, count, disabled, chapterTitle, onclick }: Props = $props();
</script>

<Button
	variant="ghost"
	size="sm"
	{disabled}
	class="h-11 min-w-11 gap-1 px-2.5 text-xs transition-colors sm:h-8 sm:min-w-0 sm:px-2 {liked
		? 'text-rose-500 hover:text-rose-600'
		: 'text-muted-foreground hover:text-foreground'}"
	{onclick}
	title={liked ? strings.volume.removeLikeTitle : strings.volume.addLikeTitle}
	aria-label={(liked
		? strings.volume.removeLikeAria(chapterTitle)
		: strings.volume.addLikeAria(chapterTitle)) + ` ${formatStatNumber(count)}`}
>
	<Heart
		class="h-3.5 w-3.5 transition-transform active:scale-125 {liked
			? 'fill-rose-500 text-rose-500'
			: ''}"
	/>
	<span class="font-medium">{formatStatNumber(count)}</span>
</Button>
