<script lang="ts">
	interface Props {
		author: string;
		body: string;
		onJump?: () => void;
	}

	let { author, body, onJump }: Props = $props();
</script>

<button
	type="button"
	class="min-w-0 flex-1 text-left transition hover:opacity-85"
	onclick={() => onJump?.()}
>
	<span class="block truncate text-[10px] font-bold text-primary">
		{author}
	</span>
	<span class="block truncate text-[11px] text-foreground">
		{body}
	</span>
</button>
