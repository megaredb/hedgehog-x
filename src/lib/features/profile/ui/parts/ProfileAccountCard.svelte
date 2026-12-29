<script lang="ts">
	import { tick } from 'svelte';
	import { Card } from '$lib/shared/ui/card';
	import { Camera, Check, Copy, Pencil } from '@lucide/svelte';
	import { Input } from '$lib/shared/ui/input';
	import { CopyFeedback } from '$lib/features/client';
	import { Button } from '$lib/shared/ui/button';
	import { UserAvatar } from '$lib/shared/ui/common';
	import { strings } from '$lib/shared/constants';
	import { formatMoscowDateLong } from '$lib/shared/lib/utils';

	interface Props {
		user: { id: string; name: string; image?: string | null };
		registeredAt: string | null;
		premium: boolean;
		premiumLifetime?: boolean;
		lastProviderLabel: string | null;
		editDisabled: boolean;
		onAvatarFile: (file: File) => void;
		onSaveName: (name: string) => Promise<string | null>;
	}

	let {
		user,
		registeredAt,
		premium,
		premiumLifetime = false,
		lastProviderLabel,
		editDisabled,
		onAvatarFile,
		onSaveName
	}: Props = $props();
	const copyFeedback = new CopyFeedback();

	let nameEditing = $state(false);
	let nameDraft = $state('');
	let nameSaving = $state(false);
	let nameError = $state<string | null>(null);
	let avatarInputEl = $state<HTMLInputElement | null>(null);

	function handleAvatarFile(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0] ?? null;
		input.value = '';
		if (file) onAvatarFile(file);
	}

	async function beginNameEdit() {
		if (editDisabled) return;
		nameDraft = user.name;
		nameError = null;
		nameEditing = true;
		await tick();
		const input = document.getElementById('profile-inline-name') as HTMLInputElement | null;
		input?.focus();
		input?.select();
	}

	async function submitName(event?: SubmitEvent) {
		event?.preventDefault();
		if (nameSaving) return;
		nameSaving = true;
		nameError = null;
		try {
			const message = await onSaveName(nameDraft);
			if (message) {
				nameError = message;
				return;
			}
			nameEditing = false;
		} finally {
			nameSaving = false;
		}
	}

	function cancelNameEdit() {
		nameEditing = false;
		nameError = null;
	}
</script>

<Card class="mt-8 gap-0 p-6">
	<div class="flex items-center gap-5">
		<button
			type="button"
			data-slot="profile-avatar-edit"
			class="group relative block size-20 shrink-0 cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed"
			onclick={() => avatarInputEl?.click()}
			disabled={editDisabled}
			aria-label={strings.profile.changeAvatarBtn}
			title={strings.profile.changeAvatarBtn}
		>
			<UserAvatar
				src={user.image}
				name={user.name}
				{premium}
				{premiumLifetime}
				size={80}
				loading="eager"
				fetchpriority="high"
				decorative
			/>
			<span
				data-slot="profile-avatar-overlay"
				class="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 rounded-full bg-black/60 text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100"
				aria-hidden="true"
			>
				<Camera class="h-5 w-5" />
				<Pencil class="h-4 w-4" />
			</span>
		</button>
		<input
			bind:this={avatarInputEl}
			id="profile-avatar-input"
			type="file"
			accept="image/png,image/jpeg,image/webp,image/gif"
			class="sr-only"
			aria-hidden="true"
			tabindex="-1"
			onchange={handleAvatarFile}
		/>
		<div class="min-w-0 flex-1">
			{#if nameEditing}
				<form
					class="flex flex-wrap items-center gap-2"
					onsubmit={submitName}
					onfocusout={(event) => {
						const next = event.relatedTarget;
						if (next instanceof Node && event.currentTarget.contains(next)) return;
						cancelNameEdit();
					}}
				>
					<Input
						id="profile-inline-name"
						bind:value={nameDraft}
						maxlength={80}
						placeholder={strings.profile.namePlaceholder}
						aria-label={strings.profile.nameLabel}
						title={strings.profile.nameHint}
						class="h-9 min-w-36 flex-1"
						onkeydown={(event) => {
							if (event.key === 'Escape') {
								event.preventDefault();
								cancelNameEdit();
							}
						}}
					/>
					<Button
						size="sm"
						type="submit"
						class="h-9"
						loading={nameSaving}
						disabled={editDisabled || nameSaving}
					>
						{strings.common.apply}
					</Button>
				</form>
				{#if nameError}
					<p class="mt-1 text-xs text-destructive">{nameError}</p>
				{/if}
			{:else}
				<div class="flex flex-wrap items-center gap-2">
					<p class="truncate text-xl font-semibold">{user.name}</p>
					<Button
						size="sm"
						variant="outline"
						class="gap-1.5"
						onclick={beginNameEdit}
						disabled={editDisabled}
					>
						<Pencil class="h-3.5 w-3.5" />
						{strings.common.edit}
					</Button>
				</div>
			{/if}
			{#if lastProviderLabel}
				<p class="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
					<span class="inline-block size-2 rounded-full bg-success-500"></span>
					{strings.profile.lastSignIn(lastProviderLabel)}
				</p>
			{/if}
		</div>
	</div>

	<dl class="mt-6 grid gap-3 text-sm sm:grid-cols-2">
		<div class="rounded-lg bg-muted/40 p-3">
			<dt class="text-xs tracking-wide text-muted-foreground uppercase">
				{strings.profile.userIdLabel}
			</dt>
			<dd
				class="mt-1 flex items-start justify-between gap-2 font-mono text-xs break-all text-foreground"
			>
				<span>{user.id}</span>
				<Button
					size="sm"
					variant="ghost"
					class="h-7 w-7 shrink-0 p-0"
					onclick={() => void copyFeedback.copy(user.id, 'user-id')}
					aria-label={copyFeedback.isCopied('user-id')
						? strings.profile.userIdCopied
						: strings.profile.copyUserId}
				>
					{#if copyFeedback.isCopied('user-id')}
						<Check class="h-3.5 w-3.5" aria-hidden="true" />
					{:else}
						<Copy class="h-3.5 w-3.5" aria-hidden="true" />
					{/if}
				</Button>
			</dd>
		</div>
		<div class="rounded-lg bg-muted/40 p-3">
			<dt class="text-xs tracking-wide text-muted-foreground uppercase">
				{strings.profile.registeredAtLabel}
			</dt>
			<dd class="mt-1 text-foreground">
				{#if registeredAt}
					<time datetime={registeredAt}>{formatMoscowDateLong(registeredAt)}</time>
				{:else}
					—
				{/if}
			</dd>
		</div>
	</dl>
</Card>
