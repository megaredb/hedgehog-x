<script lang="ts">
	import { telegramWidget } from './telegram-widget-action';
	import TelegramCommentsDirectLink from './TelegramCommentsDirectLink.svelte';
	import TelegramCommentsError from './TelegramCommentsError.svelte';
	import TelegramCommentsLoading from './TelegramCommentsLoading.svelte';
	import type { TelegramWidgetStatus } from './telegramComments';

	let {
		discussion,
		dark,
		directUrl = null,
		edgeToEdge = false,
		onContentResize
	}: {
		discussion: string;
		dark: boolean;
		directUrl?: string | null;
		edgeToEdge?: boolean;
		onContentResize?: () => void;
	} = $props();

	let widgetStatus = $state<TelegramWidgetStatus>('loading');
	let reloadNonce = $state(0);
</script>

<div class="space-y-2.5">
	{#if widgetStatus === 'loading'}
		<TelegramCommentsLoading {edgeToEdge} />
	{:else if widgetStatus === 'error'}
		<TelegramCommentsError
			{directUrl}
			{edgeToEdge}
			onRetry={() => {
				reloadNonce += 1;
			}}
		/>
	{/if}

	<!-- Telegram comments widget container via Svelte action -->
	<div
		use:telegramWidget={{
			discussion,
			dark,
			nonce: reloadNonce,
			onContentResize,
			onStatusChange: (status) => {
				widgetStatus = status;
			}
		}}
		class="block min-h-40 w-full overflow-x-hidden [&_iframe]:block [&_iframe]:w-full! [&_iframe]:max-w-full [&_iframe]:min-w-full! {widgetStatus ===
		'error'
			? 'hidden'
			: ''}"
	></div>

	{#if directUrl && widgetStatus !== 'error'}
		<TelegramCommentsDirectLink {directUrl} {edgeToEdge} />
	{/if}
</div>
