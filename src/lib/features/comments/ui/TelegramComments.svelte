<script lang="ts">
	import type { Action } from 'svelte/action';
	import { extractTelegramDiscussion, telegramDiscussionWebUrl } from '$lib/shared/lib/utils';
	import { themeState } from '$lib/features/theme/theme.svelte';
	import { forceOffline } from '$lib/features/client/force-offline.svelte';
	import { WifiOff, MessageSquare, ExternalLink, Loader2, RefreshCw } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';

	interface Props {
		discussion?: string | null;
		class?: string;
		edgeToEdge?: boolean;
		onContentResize?: () => void;
	}

	let { discussion, class: className = '', edgeToEdge = false, onContentResize }: Props = $props();

	let isOnline = $state(typeof navigator !== 'undefined' ? navigator.onLine : true);
	let widgetStatus = $state<'loading' | 'ready' | 'error'>('loading');
	let reloadNonce = $state(0);

	const parsedDiscussion = $derived(extractTelegramDiscussion(discussion));
	const directUrl = $derived(telegramDiscussionWebUrl(discussion));
	const isDark = $derived(themeState.resolved === 'dark');
	const isUnavailableOffline = $derived(!isOnline || forceOffline.enabled);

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

	type WidgetParams = { discussion: string | null; dark: boolean; nonce: number };

	const telegramWidget: Action<HTMLElement, WidgetParams> = (node, params) => {
		let current: WidgetParams | null = null;
		let timeoutId: ReturnType<typeof setTimeout> | null = null;
		let observer: MutationObserver | null = null;
		let resizeObserver: ResizeObserver | null = null;

		function clearWatchers() {
			if (timeoutId !== null) {
				clearTimeout(timeoutId);
				timeoutId = null;
			}
			observer?.disconnect();
			observer = null;
		}

		function notifyResize() {
			onContentResize?.();
		}

		if (typeof ResizeObserver !== 'undefined') {
			resizeObserver = new ResizeObserver(() => {
				notifyResize();
			});
			resizeObserver.observe(node);
		}

		function renderWidget(p: WidgetParams) {
			if (
				current &&
				current.discussion === p.discussion &&
				current.dark === p.dark &&
				current.nonce === p.nonce
			) {
				return;
			}
			current = { ...p };
			clearWatchers();
			node.replaceChildren();
			if (!p.discussion) {
				widgetStatus = 'ready';
				return;
			}

			widgetStatus = 'loading';
			let settled = false;

			const markReady = () => {
				if (settled) return;
				settled = true;
				clearWatchers();
				widgetStatus = 'ready';
				requestAnimationFrame(notifyResize);
			};

			const markError = () => {
				if (settled) return;
				settled = true;
				clearWatchers();
				widgetStatus = 'error';
			};

			observer = new MutationObserver(() => {
				const iframe = node.querySelector('iframe');
				if (!iframe) return;
				resizeObserver?.observe(iframe);
				iframe.addEventListener('load', markReady, { once: true });
				// If Telegram already injected and laid out the iframe synchronously
				if (iframe.contentWindow) {
					setTimeout(() => {
						if (!settled) markReady();
					}, 300);
				}
			});
			observer.observe(node, { childList: true, subtree: true });

			timeoutId = setTimeout(() => {
				const iframe = node.querySelector('iframe');
				if (iframe) {
					markReady();
				} else {
					markError();
				}
			}, 8000);

			const script = document.createElement('script');
			script.async = true;
			script.src = 'https://telegram.org/js/telegram-widget.js?22';
			script.setAttribute('data-telegram-discussion', p.discussion);
			script.setAttribute('data-comments-limit', '10');
			script.setAttribute('data-color', 'e06437');
			script.setAttribute('data-dark-color', 'f07b4f');
			script.setAttribute('data-colorful', '1');
			if (p.dark) {
				script.setAttribute('data-dark', '1');
			}
			script.onerror = markError;
			node.appendChild(script);
		}

		renderWidget(params);

		return {
			update(newParams) {
				renderWidget(newParams);
			},
			destroy() {
				clearWatchers();
				resizeObserver?.disconnect();
				resizeObserver = null;
				node.replaceChildren();
			}
		};
	};
</script>

<div class="w-full {className}">
	{#if isUnavailableOffline}
		<div
			class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/60 bg-muted/20 p-8 text-center {edgeToEdge
				? 'mx-4 sm:mx-0'
				: ''}"
		>
			<WifiOff class="mb-3 h-8 w-8 text-muted-foreground/60" />
			<h3 class="font-semibold text-foreground">{strings.comments.offlineTitle}</h3>
			<p class="mt-1 max-w-sm text-xs text-muted-foreground">
				{strings.comments.offlineDesc}
			</p>
		</div>
	{:else if !parsedDiscussion}
		<div
			class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/60 bg-muted/20 p-8 text-center {edgeToEdge
				? 'mx-4 sm:mx-0'
				: ''}"
		>
			<MessageSquare class="mb-3 h-8 w-8 text-muted-foreground/60" />
			<h3 class="font-semibold text-foreground">{strings.comments.unlinkedTitle}</h3>
			<p class="mt-1 max-w-sm text-xs text-muted-foreground">
				{strings.comments.unlinkedDesc}
			</p>
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
			<Button
				variant="outline"
				size="sm"
				class="mt-4 gap-2"
				href="https://t.me/hedgehogincoverlord"
				target="_blank"
				rel="noopener noreferrer"
			>
				<span>{strings.comments.goToTelegramChannel}</span>
				<ExternalLink class="h-3.5 w-3.5" />
			</Button>
		</div>
	{:else}
		<div class="space-y-2.5">
			{#if widgetStatus === 'loading'}
				<div
					class="flex items-center justify-center gap-2 rounded-xl border border-border/40 bg-muted/20 px-4 py-3 text-xs text-muted-foreground {edgeToEdge
						? 'mx-4 sm:mx-0'
						: ''}"
				>
					<Loader2 class="h-3.5 w-3.5 animate-spin" />
					<span>{strings.comments.loadingWidget}</span>
				</div>
			{:else if widgetStatus === 'error'}
				<div
					class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/60 bg-muted/20 p-6 text-center {edgeToEdge
						? 'mx-4 sm:mx-0'
						: ''}"
				>
					<MessageSquare class="mb-2.5 h-7 w-7 text-muted-foreground/60" />
					<h3 class="text-sm font-semibold text-foreground">{strings.comments.blockedTitle}</h3>
					<p class="mt-1 max-w-sm text-xs text-muted-foreground">
						{strings.comments.blockedDesc}
					</p>
					<div class="mt-4 flex flex-wrap items-center justify-center gap-2">
						{#if directUrl}
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
							<Button
								variant="default"
								size="sm"
								class="gap-2"
								href={directUrl}
								target="_blank"
								rel="noopener noreferrer"
							>
								<span>{strings.comments.openInTelegram}</span>
								<ExternalLink class="h-3.5 w-3.5" />
							</Button>
						{/if}
						<Button
							variant="outline"
							size="sm"
							class="gap-1.5"
							onclick={() => {
								reloadNonce += 1;
							}}
						>
							<RefreshCw class="h-3.5 w-3.5" />
							<span>Повторить</span>
						</Button>
					</div>
				</div>
			{/if}

			<!-- Telegram comments widget container via Svelte action -->
			<div
				use:telegramWidget={{ discussion: parsedDiscussion, dark: isDark, nonce: reloadNonce }}
				class="block min-h-40 w-full overflow-x-hidden [&_iframe]:block [&_iframe]:w-full! [&_iframe]:max-w-full [&_iframe]:min-w-full! {widgetStatus ===
				'error'
					? 'hidden'
					: ''}"
			></div>

			{#if directUrl && widgetStatus !== 'error'}
				<div class="flex justify-end {edgeToEdge ? 'px-4 sm:px-0' : ''}">
					<!-- eslint-disable svelte/no-navigation-without-resolve -->
					<a
						href={directUrl}
						target="_blank"
						rel="noopener noreferrer"
						class="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition hover:text-foreground"
					>
						<span>{strings.comments.openInTelegram}</span>
						<ExternalLink class="h-3 w-3" />
					</a>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				</div>
			{/if}
		</div>
	{/if}
</div>
