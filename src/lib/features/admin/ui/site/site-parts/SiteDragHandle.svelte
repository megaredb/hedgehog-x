<script lang="ts">
	import { GripVertical } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';

	let {
		onDragStart,
		onDragEnd,
		title = adminStrings.contentDragActionTitle
	}: {
		onDragStart?: (event: DragEvent) => void;
		onDragEnd?: () => void;
		title?: string;
	} = $props();
</script>

<span
	class="cursor-grab rounded p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground active:cursor-grabbing"
	draggable="true"
	{title}
	aria-hidden="true"
	ondragstart={onDragStart}
	ondragend={onDragEnd}
>
	<GripVertical class="h-4 w-4" />
</span>
