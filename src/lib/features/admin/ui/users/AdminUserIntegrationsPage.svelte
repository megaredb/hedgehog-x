<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { adminStrings, adminTitle } from '$lib/shared/constants';
	import { resolve } from '$app/paths';
	import { ArrowLeft } from '@lucide/svelte';
	import { PageHeader } from '$lib/shared/ui/page-header';
	import { onMount, untrack } from 'svelte';
	import type { DiscordStatus, TelegramStatus } from '$lib/server/integrations/status';
	import type {
		AdminUserIntegrationsActionData,
		AdminUserIntegrationsPageData
	} from '$lib/server/admin-user-integrations-page';
	import {
		AdminBoostyIntegrationCard,
		AdminDiscordIntegrationCard,
		AdminIntegrationsStatusBanner,
		AdminTelegramIntegrationCard,
		fetchIntegrationStatus,
		integrationErrorMessage
	} from './users-parts';

	let {
		data,
		form
	}: { data: AdminUserIntegrationsPageData; form: AdminUserIntegrationsActionData } = $props();
	let telegram = $state<TelegramStatus>(untrack(() => data.telegram));
	let discord = $state<DiscordStatus>(untrack(() => data.discord));
	let statusLoading = $state(true);
	let statusError = $state('');

	async function refreshStatus() {
		statusLoading = true;
		statusError = '';
		try {
			const payload = await fetchIntegrationStatus();
			telegram = payload.telegram;
			discord = payload.discord;
		} catch (error) {
			statusError = integrationErrorMessage(error);
		} finally {
			statusLoading = false;
		}
	}

	onMount(refreshStatus);
</script>

<svelte:head><title>{adminTitle(adminStrings.integrationsTitle)}</title></svelte:head>

<div class="space-y-6">
	<div class="space-y-6">
		<a
			class="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
			href={resolve('/admin/users')}
		>
			<ArrowLeft class="h-3.5 w-3.5" />
			{adminStrings.integrationsBackToUsers}
		</a>
		<PageHeader title={adminStrings.integrationsTitle} />
	</div>

	<AdminIntegrationsStatusBanner
		loading={statusLoading}
		{statusError}
		formError={form?.error}
		formSuccess={form?.success}
		formMessage={form?.message}
	/>

	<div class="grid gap-4 lg:grid-cols-2">
		<AdminTelegramIntegrationCard
			config={data.config}
			{telegram}
			loading={statusLoading}
			onRefresh={refreshStatus}
		/>
		<AdminDiscordIntegrationCard
			config={data.config}
			{discord}
			loading={statusLoading}
			onRefresh={refreshStatus}
		/>
	</div>

	<AdminBoostyIntegrationCard config={data.config} {telegram} {discord} />
</div>
