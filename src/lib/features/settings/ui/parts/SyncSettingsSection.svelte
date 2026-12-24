<script lang="ts">
	import { untrack } from 'svelte';
	import { ArrowUpDown, ChevronDown, RefreshCw, Trash2, Wifi, WifiOff, X } from '@lucide/svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { Separator } from '$lib/shared/ui/separator';
	import { strings } from '$lib/shared/constants';
	import { formatRelativeTime, pluralRu } from '$lib/shared/lib/utils';
	import SettingsSectionCard from './SettingsSectionCard.svelte';

	interface SyncQueueItem {
		id: number;
		label: string;
		detail: string;
		timestamp: number;
	}

	interface Props {
		active: boolean;
		isOnline: boolean;
		isSignedIn: boolean;
		isSyncing: boolean;
		pendingCount: number;
		pendingItems: readonly SyncQueueItem[];
		lastError: string | null;
		lastSyncedAt: number | null;
		queueInitiallyExpanded?: boolean;
		onManualSync: () => void | Promise<void>;
		onRemoveQueueItem: (id: number) => void;
		onClearQueue: () => void;
	}

	let {
		active,
		isOnline,
		isSignedIn,
		isSyncing,
		pendingCount,
		pendingItems,
		lastError,
		lastSyncedAt,
		queueInitiallyExpanded = false,
		onManualSync,
		onRemoveQueueItem,
		onClearQueue
	}: Props = $props();

	let queueExpanded = $state(untrack(() => queueInitiallyExpanded));
</script>

<SettingsSectionCard
	{active}
	id="sync"
	title={strings.settings.syncSection}
	description={strings.settings.syncStatus}
	icon={ArrowUpDown}
>
	{#snippet headerAction()}
		{#if isSignedIn && lastSyncedAt}
			<span class="text-xs text-muted-foreground">
				Обновлено: {formatRelativeTime(new Date(lastSyncedAt))}
			</span>
		{/if}
	{/snippet}

	<!-- Online status -->
	<div class="flex items-center justify-between">
		<div class="space-y-0.5">
			<span class="text-sm font-medium">{strings.settings.connectionStatusTitle}</span>
			<p class="text-xs text-muted-foreground">{strings.settings.connectionStatusDesc}</p>
		</div>
		{#if isOnline}
			<div
				class="flex items-center gap-2 rounded-full border border-success-500/20 bg-success-500/10 px-3 py-1 text-xs font-medium text-success-600 dark:text-success-400"
			>
				<span class="relative flex size-2">
					<span
						class="absolute inline-flex h-full w-full animate-ping rounded-full bg-success-400 opacity-75"
					></span>
					<span class="relative inline-flex size-2 rounded-full bg-success-500"></span>
				</span>
				<Wifi class="size-3.5" />
				<span>{strings.settings.statusOnline}</span>
			</div>
		{:else}
			<div
				class="flex items-center gap-2 rounded-full border border-warning-500/20 bg-warning-500/10 px-3 py-1 text-xs font-medium text-warning-600 dark:text-warning-400"
			>
				<span class="size-2 rounded-full bg-warning-500"></span>
				<WifiOff class="size-3.5" />
				<span>{strings.settings.statusOffline}</span>
			</div>
		{/if}
	</div>

	<Separator />

	<!-- Sync queue count & inspector -->
	<div class="space-y-3">
		<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
			<div class="space-y-0.5">
				<span class="text-sm font-medium">{strings.settings.queueCount}</span>
				<p class="text-xs text-muted-foreground">
					{strings.settings.queueCountDesc}
				</p>
			</div>
			<div class="flex items-center gap-2">
				<Badge variant={pendingCount > 0 ? 'default' : 'secondary'} class="w-fit font-mono text-xs">
					{pendingCount}
					{pluralRu(pendingCount, ...strings.settings.operationForms)}
				</Badge>
				{#if pendingCount > 0}
					<Button
						type="button"
						variant="ghost"
						size="sm"
						class="h-7 gap-1 px-2 text-xs"
						onclick={() => (queueExpanded = !queueExpanded)}
					>
						<span>{queueExpanded ? 'Скрыть' : 'Показать'}</span>
						<ChevronDown
							class="size-3.5 transition-transform {queueExpanded ? 'rotate-180' : ''}"
						/>
					</Button>
				{/if}
			</div>
		</div>

		{#if lastError}
			<p
				class="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
			>
				Последняя ошибка: {lastError}
			</p>
		{/if}

		{#if queueExpanded && pendingItems.length > 0}
			<div class="space-y-2 rounded-xl border border-border/60 bg-muted/20 p-3">
				<ul class="max-h-60 space-y-1.5 overflow-y-auto overscroll-contain pr-1">
					{#each pendingItems as item (item.id)}
						<li
							class="flex items-center justify-between gap-2 rounded-lg border border-border/40 bg-background/80 px-2.5 py-2 text-xs"
						>
							<div class="min-w-0">
								<p class="truncate font-medium text-foreground">{item.label}</p>
								<p class="truncate text-xs text-muted-foreground">
									{item.detail} · {formatRelativeTime(new Date(item.timestamp))}
								</p>
							</div>
							<Button
								type="button"
								variant="ghost"
								size="icon"
								class="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
								title="Удалить из очереди"
								aria-label="Удалить действие из очереди"
								onclick={() => onRemoveQueueItem(item.id)}
							>
								<X class="size-3.5" />
							</Button>
						</li>
					{/each}
				</ul>
				<div class="flex justify-end">
					<Button
						type="button"
						variant="ghost"
						size="sm"
						class="h-7 text-xs text-muted-foreground hover:text-destructive"
						onclick={onClearQueue}
					>
						<Trash2 class="mr-1 size-3.5" />
						Очистить очередь
					</Button>
				</div>
			</div>
		{/if}
	</div>

	<Separator />

	<!-- Manual sync trigger -->
	<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
		<div class="space-y-0.5">
			<span class="text-sm font-medium">{strings.settings.syncNowBtn}</span>
			<p class="text-xs text-muted-foreground">
				{#if isSignedIn}
					Отправить локальные изменения и получить обновления с сервера
				{:else}
					Войдите в аккаунт для двухсторонней синхронизации между устройствами
				{/if}
			</p>
		</div>
		<Button
			type="button"
			variant="outline"
			size="sm"
			disabled={!isOnline || isSyncing || !isSignedIn}
			onclick={onManualSync}
		>
			<RefreshCw class="mr-1.5 size-4 {isSyncing ? 'animate-spin' : ''}" />
			{isSyncing ? strings.settings.syncingEllipsis : strings.settings.syncNowBtn}
		</Button>
	</div>
</SettingsSectionCard>
