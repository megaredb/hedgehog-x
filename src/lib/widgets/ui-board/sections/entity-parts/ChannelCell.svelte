<script lang="ts">
	import { CircleAlert, TriangleAlert } from '@lucide/svelte';
	import BroadcastCard from '$lib/features/broadcasts/ui/BroadcastCard.svelte';
	import { Card } from '$lib/shared/ui/card';
	import { Skeleton } from '$lib/shared/ui/skeleton';
	type ChannelState =
		'default' | 'hover' | 'pressed' | 'selected' | 'loading' | 'warning' | 'error' | 'disabled';

	let { state = 'default' }: { state?: ChannelState } = $props();

	const warning = $derived(state === 'warning');
	const failed = $derived(state === 'error');
	const disabled = $derived(state === 'disabled');

	const broadcast = {
		id: 'demo-echo',
		title: 'Разбор главы 7: Эхо в коридоре',
		description: 'Читаем фрагмент, обсуждаем любимые моменты и отвечаем на вопросы слушателей.',
		coverUrl: null,
		scheduledStartAt: '2026-12-01T12:00:00.000Z',
		startedAt: '2026-12-01T18:00:00.000Z',
		endedAt: '2026-12-01T19:30:00.000Z',
		publishedAt: '2026-12-02T12:00:00.000Z',
		versionId: 'default',
		versionTitle: null,
		hostUserId: null,
		hostName: null,
		listeners: 128,
		durationSeconds: 5420,
		itemCount: 2,
		itemsPreview: [
			{
				id: 'item-1',
				position: 0,
				chapterId: 'ch-7',
				versionId: 'default',
				title: 'Эхо в коридоре',
				chapterNumber: 7,
				volumeId: 'vol-1',
				volumeTitle: 'Начало',
				bookId: 'book-1',
				bookTitle: 'Хроники Тишины',
				durationSeconds: 2700
			},
			{
				id: 'item-2',
				position: 1,
				chapterId: 'ch-8',
				versionId: 'default',
				title: 'Тень за дверью',
				chapterNumber: 8,
				volumeId: 'vol-1',
				volumeTitle: 'Начало',
				bookId: 'book-1',
				bookTitle: 'Хроники Тишины',
				durationSeconds: 2720
			}
		],
		itemsHiddenCount: 0,
		currentItem: null,
		chapterTitle: 'Эхо в коридоре',
		volumeTitle: 'Начало',
		bookTitle: 'Хроники Тишины'
	};
</script>

{#if state === 'loading'}
	<Card
		class="w-[238px] gap-0 overflow-hidden rounded-2xl border border-border/60 bg-card/60 py-0 shadow-xs ring-0"
		aria-busy="true"
		aria-label="Загрузка трансляции"
	>
		<Skeleton class="aspect-video w-full rounded-none" />
		<div class="space-y-2 p-4">
			<div class="flex gap-1.5">
				<Skeleton class="h-5 w-20 rounded-full" />
				<Skeleton class="h-5 w-16 rounded-full" />
			</div>
			<Skeleton class="h-4 w-11/12" />
			<Skeleton class="h-3 w-2/3" />
			<div class="space-y-1.5 pt-1">
				<Skeleton class="h-3 w-full" />
				<Skeleton class="h-3 w-4/5" />
			</div>
			<div class="flex justify-between pt-2">
				<Skeleton class="h-3 w-16" />
				<Skeleton class="h-3 w-12" />
			</div>
		</div>
	</Card>
{:else}
	<div class="w-[238px] space-y-2" data-channel-state={state}>
		{#if warning || failed}
			<div
				class="flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] leading-snug font-medium {warning
					? 'border-warning-500/40 bg-warning-500/10 text-warning-700 dark:text-warning-300'
					: 'border-destructive/40 bg-destructive/10 text-destructive'}"
				role={failed ? 'alert' : 'status'}
			>
				{#if warning}
					<TriangleAlert class="mt-px h-3.5 w-3.5 shrink-0" />
				{:else}
					<CircleAlert class="mt-px h-3.5 w-3.5 shrink-0" />
				{/if}
				<span>{warning ? 'Запись ещё не опубликована' : 'Трансляция недоступна'}</span>
			</div>
		{/if}
		<div
			class={disabled ? 'pointer-events-none opacity-50 saturate-50 select-none' : ''}
			aria-disabled={disabled ? 'true' : undefined}
			inert={disabled}
		>
			<BroadcastCard {broadcast} tone="replay" />
		</div>
	</div>
{/if}
