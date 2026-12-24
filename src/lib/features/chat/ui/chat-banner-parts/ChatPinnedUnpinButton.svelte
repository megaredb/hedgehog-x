<script lang="ts">
	import { PinOff } from '@lucide/svelte';

	interface Props {
		title: string;
		ariaLabel: string;
		onUnpin: () => void;
	}

	let { title, ariaLabel, onUnpin }: Props = $props();
</script>

<button
	type="button"
	class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
	onclick={onUnpin}
	{title}
	aria-label={ariaLabel}
>
	<PinOff class="h-3.5 w-3.5" />
</button>
