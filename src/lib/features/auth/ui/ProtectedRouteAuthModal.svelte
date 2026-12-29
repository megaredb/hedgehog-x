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
	let isClosing = false;
	let compact = $state(isCompactViewport());

	onMount(() => subscribeCompactViewport((next) => (compact = next)));

	// BottomDrawer is controlled through `open`: closing must first let vaul
	// play its slide-out animation, then the parent can drop the prompt.
	function requestDrawerClose() {
		if (isClosing) return;
		isClosing = true;
		open = false;
	}

	function handleDrawerAnimationEnd(nextOpen: boolean) {
		if (!nextOpen && isClosing) onClose();
	}
</script>

{#if compact}
	<BottomDrawer
		{open}
		title={strings.authModal.defaultTitle}
		description={strings.authModal.protectedDescription}
		onCloseRequest={requestDrawerClose}
		onAnimationEnd={handleDrawerAnimationEnd}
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
