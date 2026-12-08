<script lang="ts">
	import { pageTitle } from '$lib/constants/brand';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { LogOut } from '@lucide/svelte';
	import { Button } from '$lib/components/ui/button';
	import BaseModal from '$lib/components/overlay/BaseModal.svelte';
	import { authClient } from '$lib/client/authClient';
	import { useSession } from '$lib/client/session.svelte';
	import { AUTH_PROVIDERS, type AuthProvider } from '$lib/client/providers';
	import { safeInternalPath } from '$lib/utils/safeRedirect';

	const session = useSession();

	let isSubmitting = $state<string | null>(null);
	let loginRedirected = $state(false);
	let errorMessage = $state<string | null>(null);
	let errorModalOpen = $state(false);

	const from = $derived.by(() => {
		// Support legacy ?redirect= used by admin pages and the canonical ?from=.
		const raw =
			page.url.searchParams.get('from') ?? page.url.searchParams.get('redirect') ?? resolve('/');
		const safe = safeInternalPath(raw, resolve('/'));
		// Prevent redirect loop if 'from' is the auth page itself.
		if (safe === resolve('/auth')) return resolve('/');
		return safe;
	});

	// OAuth callbacks normally return to `from`; this is a fallback for clients
	// that keep the auth page open after the session is already created.
	$effect(() => {
		if (!session.user || loginRedirected) return;
		if (from === resolve('/')) return;
		loginRedirected = true;
		window.location.assign(from);
	});

	// Handle OAuth error parameters in query string
	$effect(() => {
		if (session.user) return;
		const params = page.url.searchParams;
		if (params.get('blocked')) {
			errorMessage = 'Аккаунт заблокирован администратором. Вход временно недоступен.';
			errorModalOpen = true;
			const url = new URL(window.location.href);
			url.searchParams.delete('blocked');
			window.history.replaceState({}, '', url);
			return;
		}
		const err = params.get('error') ?? params.get('error_description');
		if (err) {
			errorMessage =
				err === 'access_denied'
					? 'Вы отменили авторизацию. Вход не выполнен.'
					: decodeURIComponent(err).replace(/^[A-Za-z_]+:\s*/, '');
			errorModalOpen = true;
			// Clean error query parameters from URL
			const url = new URL(window.location.href);
			url.searchParams.delete('error');
			url.searchParams.delete('error_description');
			url.searchParams.delete('provider');
			window.history.replaceState({}, '', url);
		}
	});

	function showError(message: string) {
		errorMessage = message;
		errorModalOpen = true;
	}

	async function startOAuth(provider: AuthProvider) {
		if (isSubmitting) return;
		isSubmitting = provider.id;
		errorMessage = null;
		try {
			// Trigger social sign-in via better-auth
			const result = (await authClient.signIn.social({
				provider: provider.id,
				callbackURL: new URL(from, window.location.origin).href
			})) as unknown as {
				data?: { url?: string; redirect?: boolean } | null;
				error?: { message?: string } | null;
			};
			if (result.error) {
				showError(result.error.message || 'Не удалось войти');
				isSubmitting = null;
				return;
			}
			const url = result.data?.url;
			if (url) {
				window.location.href = url;
				return;
			}
			isSubmitting = null;
		} catch {
			showError('Не удалось войти');
			isSubmitting = null;
		}
	}

	async function signOut() {
		await session.signOut();
		// Local state is already cleared, so the auth page is safe even offline.
		// Navigate away so a stale SSR payload cannot keep showing the account.
		await goto(resolve('/'));
	}
</script>

<svelte:head>
	<title>{pageTitle('Вход')}</title>
	<meta name="description" content="Вход в аккаунт HEDGEHOG.INC" />
</svelte:head>

<div class="flex min-h-full items-center justify-center p-6">
	<div class="w-full max-w-sm space-y-6">
		<div class="space-y-2 text-center">
			<h1 class="text-2xl font-bold tracking-tight">Вход в аккаунт</h1>
			<p class="text-sm text-muted-foreground">
				Войдите через Telegram или Discord, чтобы синхронизировать прогресс прослушивания, закладки
				и загрузки между устройствами.
			</p>
		</div>

		{#if session.user}
			<div class="space-y-4 rounded-lg border border-border/60 bg-muted/30 p-5 text-center">
				<div
					class="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary"
				>
					{#if session.user.image}
						<img
							src={session.user.image}
							alt={session.user.name}
							class="h-14 w-14 rounded-full object-cover"
						/>
					{:else}
						<span class="text-lg font-bold">{session.user.name?.charAt(0).toUpperCase()}</span>
					{/if}
				</div>
				<div>
					<p class="font-semibold">{session.user.name}</p>
				</div>
				<Button variant="outline" class="w-full" onclick={signOut}>
					<LogOut class="h-4 w-4" />
					Выйти
				</Button>
			</div>
			<p class="text-center text-xs text-muted-foreground">
				Управлять способами входа можно на
				<a href={resolve('/profile')} class="underline underline-offset-2 hover:text-foreground"
					>странице профиля</a
				>.
			</p>
		{:else}
			<div class="space-y-3">
				{#each AUTH_PROVIDERS as provider (provider.id)}
					{@const Icon = provider.icon}
					<Button
						size="lg"
						class="w-full gap-2.5 border-0 py-3 shadow-sm transition hover:brightness-110"
						style="background-color: {provider.brandColor}; color: {provider.brandForeground};"
						disabled={isSubmitting !== null}
						onclick={() => startOAuth(provider)}
					>
						<Icon class="h-5 w-5 shrink-0" />
						{#if isSubmitting === provider.id}
							Подключение…
						{:else}
							Войти через {provider.label}
						{/if}
					</Button>
				{/each}

				<p class="text-center text-xs text-muted-foreground">
					Входя через Telegram, вы соглашаетесь на передачу имени, username и фото профиля. Входя
					через Discord — на передачу имени и аватара.
				</p>
				<p class="text-center text-xs text-muted-foreground">
					<a class="underline" href={resolve('/privacy')}>Политика конфиденциальности</a>
					<span aria-hidden="true"> · </span>
					<a class="underline" href={resolve('/terms')}>Условия использования</a>
				</p>
			</div>
		{/if}
	</div>

	<!-- Auth error modal -->
	<BaseModal
		bind:open={errorModalOpen}
		title="Не удалось войти"
		description={errorMessage ?? ''}
		showCloseButton={true}
		onClose={() => (errorModalOpen = false)}
	>
		{#snippet footer()}
			<Button variant="outline" class="w-full" onclick={() => (errorModalOpen = false)}>
				Понятно
			</Button>
		{/snippet}
	</BaseModal>
</div>
