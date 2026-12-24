<script lang="ts">
	import { X } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';

	interface Props {
		errorMessage: string | null;
		noticeMessage: string | null;
		onRetry: () => void;
		onDismissError: () => void;
		onDismissNotice: () => void;
	}

	let { errorMessage, noticeMessage, onRetry, onDismissError, onDismissNotice }: Props = $props();
</script>

{#if errorMessage}
	<div
		class="absolute inset-x-0 bottom-full z-[100] flex items-center gap-2 border-b border-destructive/30 bg-destructive/10 px-4 py-1.5 text-xs text-destructive backdrop-blur"
		role="alert"
	>
		<span class="min-w-0 flex-1 text-left">{errorMessage}</span>
		<button
			type="button"
			class="shrink-0 rounded px-2 py-0.5 text-[11px] font-semibold underline underline-offset-2 hover:bg-destructive/10"
			onclick={onRetry}
		>
			{strings.player.audioErrorRetry}
		</button>
		<button
			type="button"
			class="shrink-0 rounded p-0.5 opacity-70 hover:opacity-100"
			aria-label={strings.player.audioErrorDismiss}
			onclick={onDismissError}
		>
			<X class="size-3.5" />
		</button>
	</div>
{:else if noticeMessage}
	<div
		class="absolute inset-x-0 bottom-full z-[100] flex items-center justify-between gap-2 border-b border-warning-500/20 bg-warning-500/10 px-4 py-1.5 text-xs text-warning-700 backdrop-blur dark:text-warning-300"
		role="status"
	>
		<span class="min-w-0 truncate">{noticeMessage}</span>
		<button
			type="button"
			class="shrink-0 rounded p-0.5 opacity-70 hover:opacity-100"
			aria-label="Скрыть уведомление"
			onclick={onDismissNotice}
		>
			<X class="size-3.5" />
		</button>
	</div>
{/if}
