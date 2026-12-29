<script lang="ts">
	import { TelegramIcon } from '$lib/shared/ui/brand-icons';
	import { strings } from '$lib/shared/constants';
	import TelegramWalletCard from '../TelegramWalletCard.svelte';

	let { onOpen }: { onOpen: () => void } = $props();
</script>

<section class="min-w-0">
	<div class="mb-3 flex items-center gap-2">
		<TelegramIcon class="h-5 w-5 text-info-500" size={20} />
		<h2 class="text-base font-semibold">Telegram</h2>
	</div>
	<button
		type="button"
		data-guide="telegram-support-open"
		onclick={onOpen}
		class="group block w-full text-left transition hover:brightness-105"
	>
		<span class="sr-only">{strings.broadcasts.openTelegramWalletSr}</span>
		<TelegramWalletCard />
	</button>
</section>
