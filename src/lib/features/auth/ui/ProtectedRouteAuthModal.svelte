<script lang="ts">
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { strings } from '$lib/shared/constants';
	import AuthSignInPanel from './parts/AuthSignInPanel.svelte';

	interface Props {
		redirectTo: string;
		onClose: () => void;
	}

	let { redirectTo, onClose }: Props = $props();
	let open = $state(true);
</script>

<BaseModal
	bind:open
	title={strings.authModal.defaultTitle}
	description={strings.authModal.protectedDescription}
	{onClose}
>
	<AuthSignInPanel returnTo={redirectTo} />
</BaseModal>
