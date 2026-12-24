<script lang="ts">
	import { Reply } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import AttachmentDismissButton from './AttachmentDismissButton.svelte';

	interface Props {
		replyTo: { name: string; body: string };
		onClear: () => void;
	}

	let { replyTo, onClear }: Props = $props();
</script>

<div class="mb-2 flex items-center gap-2 rounded-xl border border-primary/25 bg-muted/40 p-2">
	<Reply class="h-4 w-4 shrink-0 text-primary" />
	<div class="min-w-0 flex-1">
		<p class="text-[10px] font-semibold text-primary">
			{strings.broadcasts.replyToName(replyTo.name)}
		</p>
		<p class="truncate text-[9px] text-muted-foreground">{replyTo.body}</p>
	</div>
	<AttachmentDismissButton label={strings.broadcasts.cancelReplyAria} onclick={onClear} />
</div>
