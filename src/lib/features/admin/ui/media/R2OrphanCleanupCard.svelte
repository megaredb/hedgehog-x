<script lang="ts">
	import { untrack } from 'svelte';
	import { HardDrive } from '@lucide/svelte';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { adminToast } from '$lib/features/admin/ui/toast.svelte';
	import {
		orphanCleanupSuccessMessage,
		R2OrphanCleanupConfirm,
		R2OrphanCleanupToolbar,
		R2OrphanScanResult,
		type OrphanScanResult,
		type OrphanScope
	} from '$lib/features/admin/ui/media/media-parts';

	interface Props {
		defaultScope?: 'all' | 'user_uploads';
		allowScopeSwitch?: boolean;
	}

	let { defaultScope = 'all', allowScopeSwitch = true }: Props = $props();

	let scope = $state<OrphanScope>(untrack(() => defaultScope));
	let scanning = $state(false);
	let cleaning = $state(false);
	let confirmCleanupOpen = $state(false);
	let scanResult = $state<OrphanScanResult | null>(null);

	function changeScope(next: OrphanScope) {
		if (next === scope) return;
		scope = next;
		scanResult = null;
		confirmCleanupOpen = false;
	}

	async function runOrphanScan() {
		const requestedScope = scope;
		scanning = true;
		try {
			const res = await fetch(`/api/admin/r2/orphans?scope=${requestedScope}`, {
				cache: 'no-store'
			});
			const payload = await res.json().catch(() => null);
			if (!res.ok) throw new Error(payload?.message ?? 'Не удалось выполнить проверку');
			if (requestedScope !== scope) return;
			scanResult = payload;
		} catch (e) {
			adminToast.error(e instanceof Error ? e.message : 'Ошибка проверки осиротевших файлов');
		} finally {
			scanning = false;
		}
	}

	async function runOrphanCleanup() {
		if (!scanResult || scanResult.scope !== scope) {
			confirmCleanupOpen = false;
			adminToast.error('Область сканирования изменилась. Запустите поиск заново.');
			return;
		}
		cleaning = true;
		confirmCleanupOpen = false;
		try {
			const res = await fetch(`/api/admin/r2/orphans?scope=${scope}`, { method: 'POST' });
			const payload = await res.json().catch(() => null);
			if (!res.ok) throw new Error(payload?.message ?? 'Не удалось удалить осиротевшие файлы');
			adminToast.success(
				orphanCleanupSuccessMessage(payload.deletedCount ?? 0, payload.freedBytes ?? 0)
			);
			await runOrphanScan();
		} catch (e) {
			adminToast.error(e instanceof Error ? e.message : 'Ошибка очистки R2');
		} finally {
			cleaning = false;
		}
	}
</script>

<Card class="border-border/60">
	<CardHeader class="pb-3">
		<CardTitle class="flex items-center gap-2 text-base">
			<HardDrive class="h-4 w-4 text-primary" />
			Очистка неиспользуемых файлов
		</CardTitle>
		<CardDescription class="mt-1 text-xs">
			Поиск файлов старше 24 часов, на которые не ссылается ни одна таблица контента, настроек или
			пользователей.
		</CardDescription>
	</CardHeader>
	<CardContent class="space-y-3">
		<R2OrphanCleanupToolbar
			{allowScopeSwitch}
			{scope}
			{scanning}
			{cleaning}
			result={scanResult}
			onscopechange={changeScope}
			onscan={runOrphanScan}
			oncleanuprequest={() => (confirmCleanupOpen = true)}
		/>

		{#if scanResult}
			<R2OrphanScanResult result={scanResult} />
		{/if}
	</CardContent>
</Card>

<R2OrphanCleanupConfirm
	bind:open={confirmCleanupOpen}
	{scope}
	{scanResult}
	onconfirm={runOrphanCleanup}
/>
