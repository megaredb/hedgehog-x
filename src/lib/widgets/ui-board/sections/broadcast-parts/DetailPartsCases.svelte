<script lang="ts">
	import BroadcastDetailChatArea from '$lib/features/broadcasts/ui/program-parts/BroadcastDetailChatArea.svelte';
	import BroadcastDetailSidebar from '$lib/features/broadcasts/ui/program-parts/BroadcastDetailSidebar.svelte';
	import BroadcastEndedState from '$lib/features/broadcasts/ui/program-parts/BroadcastEndedState.svelte';
	import BroadcastForcedImageCard from '$lib/features/broadcasts/ui/program-parts/BroadcastForcedImageCard.svelte';
	import { cardReplay } from './data';
	import { ILLUSTRATIONS } from '../broadcast-chat-parts/fixtures';
	import { detailPageData, makeBroadcastDetailVm } from './detail-vm-fixture';

	interface Props {
		part: 'chat' | 'sidebar-listener' | 'sidebar-host' | 'ended' | 'forced';
	}

	let { part }: Props = $props();

	const listenerVm = makeBroadcastDetailVm('listener-chat');
	const hostVm = makeBroadcastDetailVm('host-program');
</script>

{#if part === 'chat'}
	<BroadcastDetailChatArea vm={listenerVm} data={detailPageData} />
{:else if part === 'sidebar-listener'}
	<BroadcastDetailSidebar vm={listenerVm} data={detailPageData} requestEndBroadcast={() => {}} />
{:else if part === 'sidebar-host'}
	<BroadcastDetailSidebar vm={hostVm} data={detailPageData} requestEndBroadcast={() => {}} />
{:else if part === 'ended'}
	<div class="relative h-[420px] w-[760px] overflow-hidden rounded-2xl bg-black">
		<BroadcastEndedState coverUrl={cardReplay.coverUrl} title={cardReplay.title} />
	</div>
{:else if part === 'forced'}
	<div class="relative h-60 w-72 overflow-hidden rounded-2xl bg-black">
		<BroadcastForcedImageCard image={ILLUSTRATIONS[1]} hostName="Анна Ковалёва" />
	</div>
{/if}
