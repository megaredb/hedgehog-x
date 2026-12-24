<script lang="ts">
	import { resolve } from '$app/paths';
	import { strings } from '$lib/shared/constants';

	interface Props {
		hideForSubscribers?: boolean;
		class?: string;
	}

	let { hideForSubscribers = false, class: className = '' }: Props = $props();
</script>

<div class="flex items-center justify-between {className}">
	<span class="uppercase">{strings.ads.badge}</span>
	{#if hideForSubscribers}
		<a href={resolve('/subscription')} class="hover:text-primary hover:underline">
			{strings.ads.hideWithSub}
		</a>
	{/if}
</div>
