<script lang="ts">
	import BroadcastOwnerActions from '$lib/features/broadcasts/ui/BroadcastOwnerActions.svelte';
	import { BROADCAST_STARTED_AT } from './fixtures';

	let { state }: { state: 'scheduled' | 'live' } = $props();
</script>

<div
	class="w-[440px] rounded-2xl border border-border/50 bg-card/90 px-2 py-3 text-card-foreground shadow-sm"
	data-owner-actions-state={state}
>
	<!-- inert: production-формы отправляют POST на ?/startBroadcast / ?/endBroadcast / ?/deleteBroadcast -->
	<div inert>
		<BroadcastOwnerActions
			broadcast={{
				id: 'broadcast-demo',
				startedAt: state === 'live' ? BROADCAST_STARTED_AT : null,
				endedAt: null
			}}
		/>
	</div>
</div>
