<script lang="ts">
	import { resolve } from '$app/paths';
	import { Crown } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { strings } from '$lib/shared/constants';

	interface Props {
		open: boolean;
		needsSub: boolean;
		errorText: string;
		onClose: () => void;
	}

	let { open = $bindable(), needsSub, errorText, onClose }: Props = $props();
</script>

<BaseModal
	bind:open
	title={needsSub ? strings.bookmarks.subscriptionFeatureTitle : strings.bookmarks.shareFailedTitle}
	description={errorText}
	widthClass="sm:max-w-sm"
	{onClose}
>
	{#snippet footer()}
		<Button variant="outline" onclick={onClose}>{strings.common.close}</Button>
		{#if needsSub}
			<Button href={resolve('/subscription')} class="gap-1.5">
				<Crown class="h-4 w-4" />
				<span>{strings.bookmarks.subscribeBtn}</span>
			</Button>
		{/if}
	{/snippet}
</BaseModal>
