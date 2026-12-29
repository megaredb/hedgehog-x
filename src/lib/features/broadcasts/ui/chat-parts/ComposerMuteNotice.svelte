<script lang="ts">
	import type { MyBroadcastMute } from '$lib/entities/broadcast';
	import { strings } from '$lib/shared/constants';

	interface Props {
		myMute: MyBroadcastMute;
	}

	let { myMute }: Props = $props();
</script>

<div
	class="mb-2 rounded-lg border border-warning-500/30 bg-warning-500/10 px-2.5 py-2 text-[11px] text-warning-700 dark:text-warning-300"
	role="status"
>
	{myMute.untilEnd || !myMute.expiresAt
		? strings.broadcasts.mutedGeneric
		: strings.broadcasts.mutedUntil(
				new Date(myMute.expiresAt).toLocaleTimeString('ru-RU', {
					hour: '2-digit',
					minute: '2-digit'
				})
			)}
</div>
