<script lang="ts">
	import { Lock } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';

	interface Props {
		subscribeHref: string;
		onDismiss: () => void;
	}

	let { subscribeHref, onDismiss }: Props = $props();
</script>

<div
	class="rounded-2xl border border-warning-500/30 bg-warning-500/10 p-4 text-sm text-warning-950 dark:text-warning-100"
	role="status"
>
	<div class="flex flex-wrap items-start justify-between gap-3">
		<div class="flex gap-2">
			<Lock class="mt-0.5 h-4 w-4 shrink-0" />
			<div>
				<p class="font-semibold">{strings.broadcasts.subRequiredTitle}</p>
				<p class="mt-1 text-xs opacity-80">{strings.broadcasts.subRequiredDesc}</p>
			</div>
		</div>
		<div class="flex shrink-0 gap-2">
			<Button href={subscribeHref} size="sm">{strings.broadcasts.subscribeCtaBtn}</Button>
			<Button variant="ghost" size="sm" onclick={onDismiss}>
				{strings.broadcasts.laterBtn}
			</Button>
		</div>
	</div>
</div>
