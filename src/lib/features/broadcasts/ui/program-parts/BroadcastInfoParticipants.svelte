<script lang="ts">
	import { ShieldBan } from '@lucide/svelte';
	import {
		isProtectedFromMute,
		type ChatMuteEntry,
		type MuteDurationMinutes
	} from '$lib/entities/chat';
	import { Button } from '$lib/shared/ui/button';
	import { UserAvatar } from '$lib/shared/ui/common';
	import { strings } from '$lib/shared/constants';

	interface Participant {
		id: string;
		name: string;
		image: string | null;
		premium: boolean;
		role?: string;
	}

	interface Props {
		kind: string;
		audienceCount: number;
		participants: Participant[];
		canModerateChat: boolean;
		currentUserId: string | null;
		hostUserId: string | null;
		mutedUsers: ChatMuteEntry[];
		onMuteUser?: (userId: string, durationMinutes: MuteDurationMinutes, name: string) => void;
		onUnmuteUser?: (userId: string) => void;
	}

	let {
		kind,
		audienceCount,
		participants,
		canModerateChat,
		currentUserId,
		hostUserId,
		mutedUsers,
		onMuteUser,
		onUnmuteUser
	}: Props = $props();

	let mutePickerUserId = $state<string | null>(null);
	const mutedUserIds = $derived(new Set(mutedUsers.map((entry) => entry.userId)));
</script>

<div class="mt-3 flex items-center justify-between gap-2 border-t border-border/40 pt-3">
	<h3 class="text-xs font-bold">
		{kind === 'live'
			? strings.broadcasts.onBroadcastTab
			: kind === 'scheduled'
				? strings.broadcasts.inChatTab
				: strings.broadcasts.listenedTab}
	</h3>
	<span class="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground"
		>{audienceCount}</span
	>
</div>
<div class="mt-2 space-y-1">
	{#each participants as participant (participant.id)}
		{@const isMuted = mutedUserIds.has(participant.id)}
		{@const canMuteParticipant = Boolean(
			canModerateChat &&
			onMuteUser &&
			participant.id !== currentUserId &&
			!isProtectedFromMute(participant.id, participant.role, hostUserId)
		)}
		<div class="rounded-lg px-2 py-1.5 hover:bg-muted/40">
			<div class="flex items-center gap-2">
				<UserAvatar
					src={participant.image}
					name={participant.name}
					premium={participant.premium}
					size={32}
					decorative
				/>
				<span class="min-w-0 flex-1 truncate text-xs">{participant.name}</span>
				{#if canModerateChat && isMuted}
					<span
						class="shrink-0 rounded-full bg-warning-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-warning-600 dark:text-warning-300"
					>
						{strings.broadcasts.mutedBadge}
					</span>
					{#if onUnmuteUser}
						<Button
							type="button"
							variant="outline"
							size="sm"
							class="h-6 shrink-0 px-2 text-[10px]"
							onclick={() => onUnmuteUser(participant.id)}
						>
							{strings.broadcasts.unmuteShortBtn}
						</Button>
					{/if}
				{:else if canMuteParticipant}
					<button
						type="button"
						class="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition {mutePickerUserId ===
						participant.id
							? 'bg-warning-500/15 text-warning-500'
							: 'text-muted-foreground hover:bg-muted hover:text-foreground'}"
						onclick={() =>
							(mutePickerUserId = mutePickerUserId === participant.id ? null : participant.id)}
						title={strings.broadcasts.muteInChatTitle}
						aria-label={strings.broadcasts.muteUserAria(participant.name)}
						aria-expanded={mutePickerUserId === participant.id}
					>
						<ShieldBan class="h-3.5 w-3.5" />
					</button>
				{/if}
			</div>
			{#if canMuteParticipant && !isMuted && mutePickerUserId === participant.id}
				<div class="mt-1.5 flex flex-wrap items-center gap-1 pl-10 text-[10px]">
					<button
						type="button"
						class="rounded-md bg-muted px-2 py-0.5 font-medium transition hover:bg-warning-500/20 hover:text-warning-600 dark:hover:text-warning-300"
						onclick={() => {
							mutePickerUserId = null;
							onMuteUser?.(participant.id, 5, participant.name);
						}}
					>
						{strings.broadcasts.mute5Min}
					</button>
					<button
						type="button"
						class="rounded-md bg-muted px-2 py-0.5 font-medium transition hover:bg-warning-500/20 hover:text-warning-600 dark:hover:text-warning-300"
						onclick={() => {
							mutePickerUserId = null;
							onMuteUser?.(participant.id, 15, participant.name);
						}}
					>
						{strings.broadcasts.mute15Min}
					</button>
					<button
						type="button"
						class="rounded-md bg-muted px-2 py-0.5 font-medium transition hover:bg-warning-500/20 hover:text-warning-600 dark:hover:text-warning-300"
						onclick={() => {
							mutePickerUserId = null;
							onMuteUser?.(participant.id, null, participant.name);
						}}
					>
						{strings.broadcasts.muteUntilEnd}
					</button>
				</div>
			{/if}
		</div>
	{:else}
		<p class="py-6 text-center text-xs text-muted-foreground">
			{strings.broadcasts.nobodyHereYet}
		</p>
	{/each}
</div>
