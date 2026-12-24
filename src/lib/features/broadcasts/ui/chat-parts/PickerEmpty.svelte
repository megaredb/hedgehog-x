<script lang="ts">
	interface Props {
		text: string;
		compact?: boolean;
	}

	let { text, compact = false }: Props = $props();
</script>

<p
	class={compact
		? 'py-3 text-center text-[10px] text-muted-foreground'
		: 'py-6 text-center text-xs text-muted-foreground'}
>
	{text}
</p>
