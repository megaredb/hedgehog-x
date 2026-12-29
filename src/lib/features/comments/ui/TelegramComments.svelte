<script lang="ts">
	import { TelegramComments as TelegramCommentsView } from '$lib/features/comments/ui/comment-parts';

	interface Props {
		discussion?: string | null;
		class?: string;
		edgeToEdge?: boolean;
		onContentResize?: () => void;
	}

	let { discussion, class: className = '', edgeToEdge = false, onContentResize }: Props = $props();
</script>

<TelegramCommentsView {discussion} class={className} {edgeToEdge} {onContentResize} />
