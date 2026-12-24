<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { adminStrings, adminTitle } from '$lib/shared/constants';
	import { onMount, untrack } from 'svelte';
	import type { DiscordStatus, TelegramStatus } from '$lib/server/integrations/status';
	import type {
		AdminUserIntegrationsActionData,
		AdminUserIntegrationsPageData
	} from '$lib/server/admin-user-integrations-page';
	import {
		AdminBoostyIntegrationCard,
		AdminDiscordIntegrationCard,
		AdminIntegrationsHeader,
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
	<AdminIntegrationsHeader />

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
