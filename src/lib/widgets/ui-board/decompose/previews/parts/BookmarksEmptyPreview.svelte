<script lang="ts">
	import { Bookmark } from '@lucide/svelte';
	import {
		Empty,
		EmptyDescription,
		EmptyHeader,
		EmptyMedia,
		EmptyTitle
	} from '$lib/shared/ui/empty';
</script>

<div class="rounded-xl border border-dashed border-border bg-card/50">
	<Empty class="gap-2 p-5">
		<EmptyHeader>
			<EmptyMedia variant="icon"><Bookmark class="size-5" /></EmptyMedia>
			<EmptyTitle>Закладок пока нет</EmptyTitle>
			<EmptyDescription>
				Нажмите на иконку закладки во время прослушивания, чтобы сохранить момент.
			</EmptyDescription>
		</EmptyHeader>
	</Empty>
</div>
