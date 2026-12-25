<script lang="ts">
	import { onMount } from 'svelte';
	import { BottomDrawer } from '$lib/shared/ui/drawer';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { strings } from '$lib/shared/constants';
	import { isCompactViewport, subscribeCompactViewport } from '$lib/shared/lib/device';
	import AuthSignInPanel from './parts/AuthSignInPanel.svelte';

	interface Props {
		redirectTo: string;
		onClose: () => void;
	}

	let { redirectTo, onClose }: Props = $props();
	let open = $state(true);
	let compact = $state(isCompactViewport());

	onMount(() => subscribeCompactViewport((next) => (compact = next)));
</script>

{#if compact}
	<BottomDrawer
		{open}
		title={strings.authModal.defaultTitle}
		description={strings.authModal.protectedDescription}
		onCloseRequest={onClose}
		onResizeClose={() => {}}
	>
		<AuthSignInPanel returnTo={redirectTo} />
	</BottomDrawer>
{:else}
	<BaseModal
		bind:open
		title={strings.authModal.defaultTitle}
		description={strings.authModal.protectedDescription}
		{onClose}
	>
		<AuthSignInPanel returnTo={redirectTo} />
	</BaseModal>
{/if}
