<script lang="ts">
	import { Eye, Lock, X } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { cn, formatDuration } from '$lib/shared/lib/utils';
	import type { GlobalPlayerMoment } from './global-player-model';

	interface Props {
		title: string;
		moments: GlobalPlayerMoment[];
		currentMoment: GlobalPlayerMoment | null;
		isBroadcast: boolean;
		showSpoilers: boolean;
		canSeek: boolean;
		listClass: string;
		isMomentLocked: (moment: GlobalPlayerMoment) => boolean;
		momentDisplaySeconds: (moment: GlobalPlayerMoment) => number;
		onSeek: (moment: GlobalPlayerMoment) => void;
		onToggleSpoilers: () => void;
		onClose: () => void;
	}

	let {
		title,
		moments,
		currentMoment,
		isBroadcast,
		showSpoilers,
		canSeek,
		listClass,
		isMomentLocked,
		momentDisplaySeconds,
		onSeek,
		onToggleSpoilers,
		onClose
	}: Props = $props();
</script>

<div class="mb-2 flex shrink-0 items-center justify-between gap-2">
	<p class="text-xs font-semibold">{title} ({moments.length})</p>
	<div class="flex items-center gap-1.5">
		<button
			type="button"
			class="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] text-muted-foreground transition hover:bg-muted hover:text-foreground"
			onclick={onToggleSpoilers}
		>
			<Eye class="h-3.5 w-3.5" />
			{showSpoilers ? 'Скрыть спойлеры' : 'Показать все'}
		</button>
		<button
			type="button"
			class="cursor-pointer rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
			aria-label={strings.common.close}
			onclick={onClose}
		>
			<X class="h-4 w-4" />
		</button>
	</div>
</div>
<ul class="{listClass} space-y-1.5 overflow-y-auto overscroll-contain pr-1" data-vaul-no-drag="">
	{#if moments.length === 0}
		<li
			class="rounded-xl border border-border/40 px-3 py-4 text-center text-[11px] text-muted-foreground"
		>
			Моментов пока нет
		</li>
	{/if}
	{#each moments as moment (moment.key || moment.id)}
		{@const locked = isMomentLocked(moment)}
		{@const isCurrent = (currentMoment?.key ?? currentMoment?.id) === (moment.key ?? moment.id)}
		<li>
			<button
				type="button"
				disabled={!canSeek}
				class={cn(
					'flex min-h-10 w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition',
					canSeek ? 'cursor-pointer' : 'cursor-default',
					isCurrent
						? 'border-primary/40 bg-primary/10 text-foreground'
						: canSeek
							? 'border-border/40 bg-background/80 hover:bg-muted/60'
							: 'border-border/40 bg-background/80'
				)}
				onclick={() => {
					if (!canSeek) return;
					onSeek(moment);
				}}
			>
				<span
					class="flex shrink-0 flex-col items-end gap-0.5 font-mono text-[11px] font-medium text-primary tabular-nums"
				>
					<span>{formatDuration(momentDisplaySeconds(moment))}</span>
					{#if isBroadcast}
						<span class="font-sans text-[9px] font-normal text-muted-foreground">
							{formatDuration(moment.timestampSeconds)} в главе
						</span>
					{/if}
				</span>
				<span class="flex min-w-0 flex-1 flex-col gap-0.5">
					{#if locked}
						<span class="flex items-center gap-1 text-muted-foreground">
							<Lock class="h-3 w-3 shrink-0" />
							<span class="truncate">Спойлер</span>
						</span>
					{:else}
						<span class="truncate font-medium">{moment.title}</span>
					{/if}
					{#if isBroadcast && moment.volumeTitle}
						<span class="truncate text-[10px] text-muted-foreground">
							Том «{moment.volumeTitle}»
						</span>
					{/if}
					{#if isBroadcast && moment.itemTitle}
						<span class="truncate text-[10px] text-muted-foreground">{moment.itemTitle}</span>
					{/if}
				</span>
				{#if moment.illustrationId}
					<span class="h-2 w-2 shrink-0 rounded-full bg-violet-500" title="Иллюстрация"></span>
				{/if}
			</button>
		</li>
	{/each}
</ul>
