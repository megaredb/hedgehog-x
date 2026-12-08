<script lang="ts">
	import { pageTitle } from '$lib/constants/brand';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { untrack } from 'svelte';
	import {
		Camera,
		Link2Off,
		Pencil,
		Plus,
		LogOut,
		Trash2,
		UserRound,
		ShieldAlert,
		WifiOff,
		Trophy
	} from '@lucide/svelte';
	import { online } from 'svelte/reactivity/window';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Switch } from '$lib/components/ui/switch';
	import { useSession } from '$lib/client/session.svelte';
	import { useAccounts } from '$lib/client/accounts.svelte';
	import {
		AUTH_PROVIDERS,
		providerAvatar,
		providerUsername,
		providerDisplayName,
		providerLabel
	} from '$lib/client/providers';
	import ConfirmModal from '$lib/components/overlay/ConfirmModal.svelte';
	import BaseModal from '$lib/components/overlay/BaseModal.svelte';
	import {
		DELETE_CONFIRM_TEXTS,
		computeDeleteButtons,
		nextDeleteConfirmPos
	} from '$lib/delete-confirm';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const session = useSession();
	const accounts = useAccounts();
	const isOnline = $derived(online.current ?? true);

	let showInDonorsList = $state(untrack(() => data.donorPrivacy?.showInDonorsList ?? true));
	let showDonationAmount = $state(untrack(() => data.donorPrivacy?.showDonationAmount ?? false));
	let savingPrivacy = $state(false);
	let privacyStatus = $state<{ kind: 'success' | 'error'; text: string } | null>(null);

	let editProfileOpen = $state(false);
	let editName = $state('');
	let editFile = $state<File | null>(null);
	let editPreview = $state<string | null>(null);
	let editRemoveAvatar = $state(false);
	let editSaving = $state(false);
	let editError = $state<string | null>(null);

	function openProfileEditor() {
		editName = session.user?.name ?? '';
		editFile = null;
		editRemoveAvatar = false;
		editError = null;
		if (editPreview) URL.revokeObjectURL(editPreview);
		editPreview = null;
		editProfileOpen = true;
	}

	function handleProfileFile(event: Event) {
		const file = (event.currentTarget as HTMLInputElement).files?.[0] ?? null;
		editFile = file;
		editRemoveAvatar = false;
		if (editPreview) URL.revokeObjectURL(editPreview);
		editPreview = file ? URL.createObjectURL(file) : null;
	}

	async function saveProfile() {
		if (editSaving || !isOnline) return;
		editSaving = true;
		editError = null;
		try {
			const body = new FormData();
			body.set('name', editName);
			if (editFile) body.set('avatar', editFile);
			if (editRemoveAvatar) body.set('removeAvatar', 'true');
			const response = await fetch('/api/user/profile', { method: 'POST', body });
			const result = (await response.json().catch(() => ({}))) as { error?: string };
			if (!response.ok) {
				editError = result.error ?? 'Не удалось сохранить профиль';
				return;
			}
			await session.refetch();
			editProfileOpen = false;
		} catch {
			editError = 'Ошибка сети при сохранении профиля';
		} finally {
			editSaving = false;
		}
	}

	async function saveDonorPrivacy(nextShowInList: boolean, nextShowAmount: boolean) {
		if (savingPrivacy || !isOnline) return;
		savingPrivacy = true;
		privacyStatus = null;
		const prevList = showInDonorsList;
		const prevAmount = showDonationAmount;
		showInDonorsList = nextShowInList;
		showDonationAmount = nextShowAmount;
		try {
			const res = await fetch('/api/user/privacy', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					showInDonorsList: nextShowInList,
					showDonationAmount: nextShowAmount
				})
			});
			if (!res.ok) {
				showInDonorsList = prevList;
				showDonationAmount = prevAmount;
				privacyStatus = { kind: 'error', text: 'Не удалось сохранить настройки приватности.' };
				return;
			}
			privacyStatus = { kind: 'success', text: 'Настройки приватности сохранены.' };
		} catch {
			showInDonorsList = prevList;
			showDonationAmount = prevAmount;
			privacyStatus = { kind: 'error', text: 'Ошибка сети при сохранении настроек.' };
		} finally {
			savingPrivacy = false;
		}
	}

	// Load linked accounts upon session readiness
	let loadedForUser: string | null = null;

	$effect(() => {
		const userId = session.user?.id;
		if (userId && loadedForUser !== userId) {
			loadedForUser = userId;
			accounts.load();
		}
	});

	// Redirect unauthenticated visitors to auth page (only when online)
	$effect(() => {
		if (
			!session.isPending &&
			!session.user &&
			(typeof navigator === 'undefined' || navigator.onLine)
		) {
			void goto(
				resolve(`${resolve('/auth')}?from=${encodeURIComponent(resolve('/profile'))}` as '/')
			);
		}
	});

	async function linkProvider(providerId: string) {
		const url = await accounts.link(providerId, '/profile');
		if (url) {
			window.location.href = url;
		}
	}

	async function signOut() {
		await session.signOut();
		await goto(resolve('/'));
	}

	const isLinked = (providerId: string) =>
		accounts.accounts.some((a) => a.providerId === providerId);
	const linkedAccountId = (providerId: string) =>
		accounts.accounts.find((a) => a.providerId === providerId)?.accountId ?? null;
	function isLastOne(providerId: string): boolean {
		return accounts.accounts.length <= 1 && isLinked(providerId);
	}

	// Determines last login provider matching user avatar
	function lastLoginProvider(): string | null {
		const user = session.user;
		if (!user?.image) return null;
		for (const p of AUTH_PROVIDERS) {
			if (providerAvatar(p.id, user) === user.image) return p.id;
		}
		return null;
	}

	const lastProvider = $derived(lastLoginProvider());

	// --- Unlink provider dialog state ---
	let unlinkProviderId = $state<string | null>(null);
	let unlinkModalOpen = $state(false);
	let unlinking = $state(false);
	let unlinkError = $state<string | null>(null);

	function openUnlinkModal(providerId: string) {
		unlinkProviderId = providerId;
		unlinkError = null;
		unlinkModalOpen = true;
	}

	function closeUnlinkModal() {
		unlinkProviderId = null;
		unlinkError = null;
		unlinkModalOpen = false;
	}

	async function confirmUnlink() {
		const providerId = unlinkProviderId;
		if (!providerId || unlinking) return;
		unlinking = true;
		unlinkError = null;
		const ok = await accounts.unlink(providerId);
		unlinking = false;
		if (ok) {
			closeUnlinkModal();
		} else {
			unlinkError = accounts.error ?? 'Не удалось отвязать аккаунт';
		}
	}

	// --- Multi-step account deletion ---
	let deleteConfirmStep = $state(0);
	let deleteConfirmPos = $state(0);
	let deleteModalOpen = $state(false);
	let deleting = $state(false);
	let deleteError = $state<string | null>(null);

	const deleteConfirmLabel = $derived(DELETE_CONFIRM_TEXTS[deleteConfirmStep]);
	const deleteButtons = $derived(computeDeleteButtons(deleteConfirmLabel, deleteConfirmPos));

	function openDeleteModal() {
		deleteConfirmStep = 0;
		deleteConfirmPos = Math.floor(Math.random() * 4);
		deleteError = null;
		deleteModalOpen = true;
	}

	function advanceDeleteStep() {
		deleteConfirmPos = nextDeleteConfirmPos(deleteConfirmPos);
		if (deleteConfirmStep < DELETE_CONFIRM_TEXTS.length - 1) {
			deleteConfirmStep += 1;
			return;
		}
		void performDelete();
	}

	function cancelDelete() {
		deleteModalOpen = false;
	}

	async function performDelete() {
		deleting = true;
		deleteError = null;
		const ok = await accounts.deleteAccount();
		if (!ok) {
			deleting = false;
			deleteError = accounts.error ?? 'Не удалось удалить аккаунт';
			return;
		}
		deleteModalOpen = false;
		deleting = false;
		try {
			await session.signOut();
		} catch {
			// The user and session are already deleted; still clear local state and leave.
		}
		if (navigator.onLine) window.location.href = resolve('/');
	}
</script>

<svelte:head>
	<title>{pageTitle('Профиль')}</title>
	<meta name="description" content="Управление аккаунтом, способами входа и данными профиля." />
</svelte:head>

<div class="layout-content py-6 md:py-10">
	<div class="flex items-start justify-between gap-4">
		<div>
			<h1 class="text-3xl font-bold tracking-tight">Мой аккаунт</h1>
			<p class="mt-2 text-muted-foreground">Профиль, идентификатор и способы входа.</p>
		</div>
		<Button variant="outline" size="sm" class="gap-1.5" onclick={signOut}>
			<LogOut class="h-4 w-4" />
			Выйти
		</Button>
	</div>

	{#if !isOnline}
		<div
			class="mt-4 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-600 dark:text-amber-400"
		>
			<WifiOff class="size-4 shrink-0" />
			<span
				>Вы находитесь в оффлайн-режиме. Привязка, отвязка и удаление аккаунта требуют подключения к
				сети.</span
			>
		</div>
	{/if}

	{#if session.isPending}
		<div class="mt-8 text-sm text-muted-foreground">Загрузка…</div>
	{:else}
		{#if session.user}
			{@const profileSubscription = data.subscription}
			<!-- Profile card -->
			<section class="mt-8 rounded-2xl border border-border/60 bg-card p-6 shadow-sm">
				<div class="flex items-center gap-5">
					<div
						class="relative h-20 w-20 shrink-0 rounded-full {profileSubscription?.active
							? 'p-[3px]'
							: 'ring-2 ring-border/60'}"
						style={profileSubscription?.active ? 'background-color: #10b981' : undefined}
					>
						<div
							class="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-primary/10 text-primary"
						>
							{#if session.user.image}
								<img
									src={session.user.image}
									alt={session.user.name}
									width={80}
									height={80}
									fetchpriority="high"
									class="h-full w-full object-cover"
								/>
							{:else}
								<UserRound class="h-9 w-9" />
							{/if}
						</div>
						{#if profileSubscription?.active}
							<span
								class="absolute -right-0.5 -bottom-0.5 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-bold text-white ring-2 ring-background"
								>{profileSubscription.isLifetime ? '∞' : '♛'}</span
							>
						{/if}
					</div>
					<div class="min-w-0">
						<div class="flex flex-wrap items-center gap-2">
							<p class="truncate text-xl font-semibold">{session.user.name}</p>
							<Button
								size="sm"
								variant="outline"
								class="gap-1.5"
								onclick={openProfileEditor}
								disabled={!isOnline}
							>
								<Pencil class="h-3.5 w-3.5" />
								Изменить
							</Button>
						</div>
						{#if lastProvider}
							<p class="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
								<span class="inline-block size-2 rounded-full bg-emerald-500"></span>
								Последний вход: {providerLabel(lastProvider)}
							</p>
						{/if}
					</div>
				</div>

				<dl class="mt-6 grid gap-3 text-sm sm:grid-cols-2">
					<div class="rounded-lg bg-muted/40 p-3">
						<dt class="text-xs tracking-wide text-muted-foreground uppercase">ID пользователя</dt>
						<dd class="mt-1 font-mono text-xs break-all text-foreground">{session.user.id}</dd>
					</div>
				</dl>
			</section>

			<!-- Authentication methods -->
			<section class="mt-8">
				<h2 class="text-xl font-bold tracking-tight">Способы входа</h2>
				<p class="mt-1 text-sm text-muted-foreground">
					Привяжите несколько аккаунтов (Telegram, Discord), чтобы входить с любого из них.
					Последний способ входа отвязать нельзя.
				</p>

				{#if accounts.error}
					<p class="mt-3 text-sm text-destructive">{accounts.error}</p>
				{/if}

				{#if accounts.isLoading}
					<p class="mt-4 text-sm text-muted-foreground">Загрузка способов входа…</p>
				{:else}
					<div class="mt-4 space-y-3">
						{#each AUTH_PROVIDERS as provider (provider.id)}
							{@const Icon = provider.icon}
							{@const linked = isLinked(provider.id)}
							{@const accId = linkedAccountId(provider.id)}
							{@const lastOne = isLastOne(provider.id)}
							{@const avatar = providerAvatar(provider.id, session.user)}
							{@const username = providerUsername(provider.id, session.user)}
							{@const displayName = providerDisplayName(provider.id, session.user)}
							<div
								class="flex items-center justify-between gap-4 rounded-xl border border-border/60 bg-card p-4"
							>
								<div class="flex min-w-0 items-center gap-3">
									<!-- Platform avatar if linked, otherwise brand icon -->
									{#if linked && avatar}
										<div
											class="h-11 w-11 shrink-0 overflow-hidden rounded-full border border-border/60"
										>
											<img src={avatar} alt={provider.label} class="h-11 w-11 object-cover" />
										</div>
									{:else if linked && username}
										<!-- Fallback: first letter of username -->
										<div
											class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted/60 font-semibold text-muted-foreground"
										>
											{username.charAt(0).toUpperCase()}
										</div>
									{:else}
										<div
											class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted/60 text-muted-foreground"
										>
											<Icon class="size-5" style="color: {provider.brandColor};" />
										</div>
									{/if}
									<div class="min-w-0">
										<p class="font-medium">{provider.label}</p>
										<p class="text-xs text-muted-foreground">
											{#if linked}
												{#if username}
													<span class="block sm:inline">@{username}</span>
													{#if accId}
														<span class="mx-1 hidden sm:inline">·</span>
														<span class="block sm:inline">ID {accId}</span>
													{/if}
												{:else if displayName}
													<span class="block sm:inline">{displayName}</span>
													{#if accId}
														<span class="mx-1 hidden sm:inline">·</span>
														<span class="block sm:inline">ID {accId}</span>
													{/if}
												{:else if accId}
													<span>ID {accId}</span>
												{/if}
											{:else}
												{provider.description}
											{/if}
										</p>
									</div>
								</div>

								{#if linked}
									<Button
										variant="outline"
										disabled={accounts.isPending !== null || lastOne || !isOnline}
										title={!isOnline
											? 'Недоступно в оффлайн-режиме'
											: lastOne
												? 'Нельзя отвязать последний способ входа'
												: 'Отвязать'}
										onclick={() => openUnlinkModal(provider.id)}
									>
										<Link2Off class="size-4" />
										Отвязать
									</Button>
								{:else}
									<Button
										disabled={accounts.isPending !== null || !isOnline}
										title={!isOnline ? 'Недоступно в оффлайн-режиме' : 'Привязать'}
										onclick={() => linkProvider(provider.id)}
									>
										<Plus class="size-4" />
										Привязать
									</Button>
								{/if}
							</div>
						{/each}
					</div>
				{/if}
			</section>

			<!-- Donor leaderboard privacy settings -->
			<section
				id="donor-privacy"
				class="mt-8 rounded-2xl border border-border/60 bg-card p-6 shadow-sm"
			>
				<div class="flex flex-wrap items-center justify-between gap-2">
					<div class="flex items-center gap-2">
						<Trophy class="size-5 text-amber-500" />
						<h2 class="text-lg font-bold tracking-tight">Приватность в топе донатеров</h2>
					</div>
					<a href={resolve('/donors')} class="text-xs font-medium text-primary hover:underline">
						Открыть топ донатеров
					</a>
				</div>
				<p class="mt-1 text-sm text-muted-foreground">
					Управляйте тем, как ваши пожертвования отображаются в публичном списке поддержавших.
				</p>

				<div class="mt-4 space-y-3">
					<div
						class="flex items-center justify-between gap-4 rounded-xl border border-border/50 bg-muted/20 p-3.5"
					>
						<div class="min-w-0">
							<p class="text-sm font-medium text-foreground">Показывать меня в топе донатеров</p>
							<p class="text-xs text-muted-foreground">
								Если выключено, ваше имя и аватар полностью скрываются из публичного рейтинга.
							</p>
						</div>
						<Switch
							checked={showInDonorsList}
							disabled={savingPrivacy || !isOnline}
							onCheckedChange={(checked) =>
								void saveDonorPrivacy(checked, checked ? showDonationAmount : false)}
							aria-label="Показывать меня в топе донатеров"
						/>
					</div>

					<div
						class="flex items-center justify-between gap-4 rounded-xl border border-border/50 bg-muted/20 p-3.5 {showInDonorsList
							? ''
							: 'opacity-50'}"
					>
						<div class="min-w-0">
							<p class="text-sm font-medium text-foreground">Показывать сумму донатов</p>
							<p class="text-xs text-muted-foreground">
								По умолчанию сумма скрыта — отображается только факт поддержки и место в списке.
							</p>
						</div>
						<Switch
							checked={showDonationAmount}
							disabled={savingPrivacy || !isOnline || !showInDonorsList}
							onCheckedChange={(checked) => void saveDonorPrivacy(showInDonorsList, checked)}
							aria-label="Показывать сумму донатов"
						/>
					</div>
				</div>

				{#if privacyStatus}
					<p
						class="mt-3 text-xs {privacyStatus.kind === 'error'
							? 'text-destructive'
							: 'text-emerald-600 dark:text-emerald-400'}"
						role={privacyStatus.kind === 'error' ? 'alert' : 'status'}
					>
						{privacyStatus.text}
					</p>
				{/if}
			</section>

			<!-- Danger zone: account deletion -->
			<section class="mt-10 rounded-2xl border border-destructive/30 bg-destructive/5 p-6">
				<div class="flex items-center gap-2 text-destructive">
					<ShieldAlert class="size-5" />
					<h2 class="text-lg font-bold tracking-tight">Опасная зона</h2>
				</div>
				<p class="mt-1 text-sm text-muted-foreground">
					Удаление аккаунта навсегда стирает профиль, способы входа, закладки, прогресс
					прослушивания и лайки. Подписки и история подписок также обнуляются. Если у вас есть
					активная подписка Boosty, после повторного входа через Boosty она снова откроет доступ.
					Действие необратимо.
				</p>
				<div class="mt-4">
					<Button
						variant="outline"
						class="text-destructive hover:text-destructive"
						disabled={accounts.isPending !== null || !isOnline}
						title={!isOnline ? 'Недоступно в оффлайн-режиме' : 'Удалить аккаунт'}
						onclick={openDeleteModal}
					>
						<Trash2 class="size-4" />
						Удалить аккаунт
					</Button>
				</div>
			</section>

			<!-- Account deletion confirmation modal -->
			<BaseModal
				bind:open={deleteModalOpen}
				title={DELETE_CONFIRM_TEXTS[deleteConfirmStep]}
				description="Это действие нельзя отменить. Удаление сотрёт профиль, подписки и все данные. Активная подписка Boosty не удаляется: после повторного входа через Boosty доступ восстановится."
				showCloseButton={false}
			>
				{#if deleteError}
					<p class="mt-3 text-center text-sm text-destructive">{deleteError}</p>
				{/if}

				{#snippet footer()}
					<div class="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
						{#each deleteButtons as btn (btn.key)}
							{#if btn.confirm}
								<Button
									variant="outline"
									class="w-full text-destructive hover:text-destructive"
									disabled={deleting}
									onclick={advanceDeleteStep}
								>
									{#if deleting}
										Удаление…
									{:else}
										{btn.label}
									{/if}
								</Button>
							{:else}
								<Button variant="outline" class="w-full" disabled={deleting} onclick={cancelDelete}>
									{btn.label}
								</Button>
							{/if}
						{/each}
					</div>
				{/snippet}
			</BaseModal>

			<!-- Provider unlink confirmation modal -->
			<ConfirmModal
				bind:open={unlinkModalOpen}
				title={unlinkProviderId
					? `Отвязать ${providerLabel(unlinkProviderId)}?`
					: 'Отвязать провайдера?'}
				description="Вы сможете снова привязать этот способ входа позже. Последний способ входа отвязать нельзя."
				confirmLabel="Отвязать"
				cancelLabel="Отмена"
				confirming={unlinking}
				onCancel={closeUnlinkModal}
				onConfirm={confirmUnlink}
			>
				{#if unlinkError}
					<p class="mt-3 text-center text-sm text-destructive">{unlinkError}</p>
				{/if}
			</ConfirmModal>

			<BaseModal
				bind:open={editProfileOpen}
				title="Изменить профиль"
				description="Имя и аватар будут показываться при любом способе входа. Данные Telegram и Discord сохраняются отдельно."
				widthClass="sm:max-w-md"
			>
				<div class="space-y-4">
					<div class="flex items-center gap-4">
						<div
							class="h-20 w-20 shrink-0 overflow-hidden rounded-full border border-border/60 bg-muted"
						>
							{#if editPreview || session.user.image}
								<img
									src={editPreview || session.user.image}
									alt=""
									class="h-full w-full object-cover"
								/>
							{:else}
								<div class="flex h-full items-center justify-center text-muted-foreground">
									<UserRound class="h-8 w-8" />
								</div>
							{/if}
						</div>
						<div class="space-y-2">
							<label
								for="profile-avatar-input"
								class="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-background px-3 py-2 text-xs font-medium transition hover:bg-muted"
							>
								<Camera class="h-3.5 w-3.5" />
								Сменить аватар
							</label>
							<input
								id="profile-avatar-input"
								type="file"
								accept="image/png,image/jpeg,image/webp,image/gif"
								class="sr-only"
								onchange={handleProfileFile}
							/>
							{#if editFile || editRemoveAvatar}
								<button
									type="button"
									class="block text-[11px] text-muted-foreground underline"
									onclick={() => {
										editFile = null;
										editRemoveAvatar = true;
										if (editPreview) URL.revokeObjectURL(editPreview);
										editPreview = null;
									}}
								>
									Вернуть аватар платформы
								</button>
							{/if}
						</div>
					</div>

					<div class="space-y-1.5">
						<Label for="profile-name-input">Имя</Label>
						<Input
							id="profile-name-input"
							bind:value={editName}
							maxlength={80}
							placeholder="Как вас показывать"
						/>
						<p class="text-[11px] text-muted-foreground">
							Оставьте пустым, чтобы вернуть имя платформы.
						</p>
					</div>

					{#if editError}
						<p class="text-sm text-destructive">{editError}</p>
					{/if}

					<div class="flex justify-end gap-2">
						<Button variant="outline" onclick={() => (editProfileOpen = false)}>Отмена</Button>
						<Button onclick={saveProfile} disabled={editSaving || !isOnline}>
							{editSaving ? 'Сохраняем…' : 'Сохранить'}
						</Button>
					</div>
				</div>
			</BaseModal>
		{:else if !isOnline}
			<section
				class="mt-8 rounded-2xl border border-border/60 bg-card p-6 text-sm text-muted-foreground"
			>
				Данные профиля недоступны без подключения к сети. Подключитесь к интернету, чтобы войти в
				аккаунт.
			</section>
		{/if}
	{/if}
</div>
