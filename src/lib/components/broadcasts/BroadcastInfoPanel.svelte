<script lang="ts">
	import {
		CHAT_SLOW_MODE_OPTIONS,
		type BroadcastChatMuteEntry,
		type ChatSlowModeSeconds
	} from '$lib/broadcasts/domain';
	import { Button } from '$lib/components/ui/button';
	import { Switch } from '$lib/components/ui/switch';

	interface Participant {
		id: string;
		name: string;
		image: string | null;
	}

	interface Props {
		kind: string;
		listeners: number;
		viewersCount: number;
		participants: Participant[];
		isHost: boolean;
		canManage?: boolean;
		chatEnabled: boolean;
		slowModeSeconds?: number;
		mutedUsers?: BroadcastChatMuteEntry[];
		chatByRecording?: boolean;
		className?: string;
		onSetChat: (enabled: boolean) => void;
		onSetSlowMode?: (seconds: ChatSlowModeSeconds) => void;
		onUnmuteUser?: (userId: string) => void;
		onEndBroadcast: () => void;
	}

	let {
		kind,
		listeners,
		viewersCount,
		participants,
		isHost,
		canManage = false,
		chatEnabled,
		slowModeSeconds = 0,
		mutedUsers = [],
		chatByRecording = $bindable(false),
		className = '',
		onSetChat,
		onSetSlowMode,
		onUnmuteUser,
		onEndBroadcast
	}: Props = $props();

	function formatMuteUntil(expiresAt: string | null): string {
		if (!expiresAt) return 'До конца эфира';
		const date = new Date(expiresAt);
		if (Number.isNaN(date.getTime())) return 'Временно';
		return `До ${date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`;
	}
</script>

<div class="hidden min-h-0 flex-1 flex-col overflow-y-auto p-4 {className}">
	<h2 class="text-sm font-bold">Информация</h2>
	<div class="mt-3 grid grid-cols-2 gap-2">
		<div class="rounded-xl border border-border/50 bg-muted/30 p-3">
			<p class="text-[9px] font-semibold tracking-wide text-muted-foreground uppercase">Статус</p>
			<p class="mt-1 flex items-center gap-1 text-sm font-bold">
				{#if kind === 'live'}<span class="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500"></span>
					LIVE{:else if kind === 'scheduled'}СКОРО{:else}ЗАПИСЬ{/if}
			</p>
		</div>
		<div class="rounded-xl border border-border/50 bg-muted/30 p-3">
			<p class="text-[9px] font-semibold tracking-wide text-muted-foreground uppercase">
				{kind === 'live'
					? 'Сейчас слушают'
					: kind === 'scheduled'
						? 'Сейчас на странице'
						: 'Слушало'}
			</p>
			<p class="mt-1 text-sm font-bold">
				{kind === 'live' || kind === 'scheduled' ? listeners : viewersCount}
			</p>
		</div>
	</div>
	{#if canManage}
		<label
			class="mt-3 flex items-center justify-between gap-2 rounded-xl border border-border/50 bg-muted/30 px-3 py-2 text-xs"
		>
			<span>Чат трансляции</span>
			<Switch checked={chatEnabled} onCheckedChange={onSetChat} aria-label="Чат трансляции" />
		</label>
		{#if onSetSlowMode}
			<div class="mt-2 rounded-xl border border-border/50 bg-muted/30 p-3">
				<div class="flex items-center justify-between gap-2 text-xs">
					<span class="font-medium">Медленный режим</span>
					<span class="text-[10px] text-muted-foreground">
						{slowModeSeconds > 0 ? `${slowModeSeconds} с` : 'Выкл'}
					</span>
				</div>
				<div class="mt-2 flex flex-wrap gap-1">
					{#each CHAT_SLOW_MODE_OPTIONS as seconds (seconds)}
						<button
							type="button"
							class="rounded-md px-2 py-1 text-[11px] font-medium transition {slowModeSeconds ===
							seconds
								? 'bg-primary text-primary-foreground'
								: 'bg-background/70 text-muted-foreground hover:bg-muted hover:text-foreground'}"
							onclick={() => onSetSlowMode(seconds)}
						>
							{seconds === 0 ? 'Выкл' : `${seconds} с`}
						</button>
					{/each}
				</div>
			</div>
		{/if}
	{/if}
	{#if isHost && kind === 'live'}
		<Button variant="destructive" class="mt-3 w-full lg:hidden" onclick={onEndBroadcast}>
			Завершить трансляцию
		</Button>
	{/if}
	{#if kind === 'published'}
		<label
			class="mt-3 flex items-center justify-between gap-2 rounded-xl border border-border/50 bg-muted/30 px-3 py-2 text-xs"
		>
			<span>Чат по записи</span>
			<Switch bind:checked={chatByRecording} aria-label="Чат по записи" />
		</label>
	{/if}

	{#if canManage && mutedUsers.length > 0}
		<div class="mt-4">
			<div class="flex items-center justify-between gap-2">
				<h3 class="text-xs font-bold">Ограничены в чате</h3>
				<span
					class="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-300"
				>
					{mutedUsers.length}
				</span>
			</div>
			<div class="mt-2 space-y-1.5">
				{#each mutedUsers as entry (entry.userId)}
					<div
						class="flex items-center justify-between gap-2 rounded-lg border border-border/40 bg-muted/20 px-2.5 py-1.5"
					>
						<div class="min-w-0 flex-1">
							<p class="truncate text-xs font-medium">{entry.name}</p>
							<p class="text-[10px] text-muted-foreground">{formatMuteUntil(entry.expiresAt)}</p>
						</div>
						{#if onUnmuteUser}
							<Button
								type="button"
								variant="outline"
								size="sm"
								class="h-7 shrink-0 px-2 text-[11px]"
								onclick={() => onUnmuteUser(entry.userId)}
							>
								Снять
							</Button>
						{/if}
					</div>
				{/each}
			</div>
		</div>
	{/if}

	<div class="mt-4 flex items-center justify-between gap-2">
		<h3 class="text-xs font-bold">
			{kind === 'live' ? 'На трансляции' : kind === 'scheduled' ? 'В чате' : 'Слушали'}
		</h3>
		<span class="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground"
			>{participants.length}</span
		>
	</div>
	<div class="mt-2 space-y-1">
		{#each participants as participant (participant.id)}
			<div class="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-muted/40">
				<span
					class="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-xs font-bold"
					>{participant.name.charAt(0).toUpperCase()}{#if participant.image}<img
							src={participant.image}
							alt=""
							class="absolute inset-0 h-full w-full object-cover"
							loading="lazy"
							onerror={(event) => event.currentTarget.remove()}
						/>{/if}</span
				>
				<span class="truncate text-xs">{participant.name}</span>
			</div>
		{:else}
			<p class="py-6 text-center text-xs text-muted-foreground">Пока никого нет.</p>
		{/each}
	</div>
</div>
