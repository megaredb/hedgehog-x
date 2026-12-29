<script lang="ts">
	import { Button } from '$lib/shared/ui/button';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { strings } from '$lib/shared/constants';

	interface Props {
		open: boolean;
		message: string;
	}

	let { open = $bindable(false), message }: Props = $props();
</script>

<BaseModal
	bind:open
	title={strings.auth.signInFailed}
	description={message}
	showCloseButton={true}
	onClose={() => (open = false)}
>
	{#snippet footer()}
		<Button variant="outline" class="w-full" onclick={() => (open = false)}>
			{strings.common.understood}
		</Button>
	{/snippet}
</BaseModal>
