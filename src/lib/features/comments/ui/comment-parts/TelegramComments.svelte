<script lang="ts">
	import { extractTelegramDiscussion, telegramDiscussionWebUrl } from '$lib/shared/lib/utils';
	import { themeState } from '$lib/features/theme';
	import { forceOffline } from '$lib/features/client';
	import TelegramCommentsOffline from './TelegramCommentsOffline.svelte';
	import TelegramCommentsUnlinked from './TelegramCommentsUnlinked.svelte';
	import TelegramCommentsWidget from './TelegramCommentsWidget.svelte';
	import { resolveTelegramCommentsPhase } from './telegramComments';

	interface Props {
		discussion?: string | null;
		class?: string;
		edgeToEdge?: boolean;
		onContentResize?: () => void;
	}

	let { discussion, class: className = '', edgeToEdge = false, onContentResize }: Props = $props();

	let isOnline = $state(typeof navigator !== 'undefined' ? navigator.onLine : true);

	const parsedDiscussion = $derived(extractTelegramDiscussion(discussion));
	const directUrl = $derived(telegramDiscussionWebUrl(discussion));
	const isDark = $derived(themeState.resolved === 'dark');
	const phase = $derived(
		resolveTelegramCommentsPhase({
			isOnline,
			forceOffline: forceOffline.enabled,
			hasDiscussion: Boolean(parsedDiscussion)
		})
	);

	function handleOnline() {
		isOnline = true;
	}

	function handleOffline() {
		isOnline = false;
	}

	$effect(() => {
		if (typeof window === 'undefined') return;

		window.addEventListener('online', handleOnline);
		window.addEventListener('offline', handleOffline);

		return () => {
			window.removeEventListener('online', handleOnline);
			window.removeEventListener('offline', handleOffline);
		};
	});
</script>

<div class="w-full {className}">
	{#if phase === 'offline'}
		<TelegramCommentsOffline {edgeToEdge} />
	{:else if phase === 'unlinked'}
		<TelegramCommentsUnlinked {edgeToEdge} />
	{:else}
		<TelegramCommentsWidget
			discussion={parsedDiscussion ?? ''}
			dark={isDark}
			directUrl={directUrl ?? null}
			{edgeToEdge}
			{onContentResize}
		/>
	{/if}
</div>
