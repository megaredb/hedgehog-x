<script lang="ts">
	import { HardDrive, Loader2, Trash2 } from '@lucide/svelte';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import {
		Card,
		CardContent,
		CardDescription,
		CardHeader,
		CardTitle
	} from '$lib/components/ui/card';
	import ConfirmModal from '$lib/components/overlay/ConfirmModal.svelte';
	import MediaLibraryBrowser from '$lib/components/admin/media/MediaLibraryBrowser.svelte';
	import { adminToast } from '$lib/components/admin/toast.svelte';

	let { data } = $props();

	let scope = $state<'user_uploads' | 'all'>('all');
	let scanning = $state(false);
	let cleaning = $state(false);
	let confirmCleanupOpen = $state(false);
	let scanResult = $state<{
		scope: string;
		totalCount: number;
		avatarCount: number;
		broadcastCount: number;
		otherCount: number;
		totalBytes: number;
		truncated: boolean;
		minAgeHours: number;
		deleteAllowed: boolean;
		sampleKeys: Array<{ key: string; size: number; lastModified: string | null }>;
	} | null>(null);

	function formatBytes(bytes: number): string {
		if (!Number.isFinite(bytes) || bytes <= 0) return '0 Б';
		const mb = bytes / (1024 * 1024);
		if (mb >= 1) return mb.toFixed(1) + ' МБ';
		return Math.max(1, Math.round(bytes / 1024)) + ' КБ';
	}

	async function runOrphanScan() {
		scanning = true;
		try {
			const res = await fetch(`/api/admin/r2/orphans?scope=${scope}`, { cache: 'no-store' });
			const payload = await res.json().catch(() => null);
			if (!res.ok) throw new Error(payload?.message ?? 'Не удалось выполнить проверку');
			scanResult = payload;
		} catch (e) {
			adminToast.error(e instanceof Error ? e.message : 'Ошибка проверки осиротевших файлов');
		} finally {
			scanning = false;
		}
	}

	async function runOrphanCleanup() {
		cleaning = true;
		confirmCleanupOpen = false;
		try {
			const res = await fetch(`/api/admin/r2/orphans?scope=${scope}`, { method: 'POST' });
			const payload = await res.json().catch(() => null);
			if (!res.ok) throw new Error(payload?.message ?? 'Не удалось удалить осиротевшие файлы');
			adminToast.success(
				`Удалено: ${payload.deletedCount ?? 0} (${formatBytes(payload.freedBytes ?? 0)})`
			);
			await runOrphanScan();
		} catch (e) {
			adminToast.error(e instanceof Error ? e.message : 'Ошибка очистки R2');
		} finally {
			cleaning = false;
		}
	}
</script>

<svelte:head>
	<title>Медиатека R2 | Админ-панель</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex flex-wrap items-start justify-between gap-3">
		<div>
			<h1 class="text-2xl font-bold tracking-tight">Медиатека R2</h1>
			<p class="text-sm text-muted-foreground">
				Коллаж изображений, поиск по тегам и именам, дедупликация по SHA-256 и контроль
				использований.
			</p>
		</div>
		<div class="flex items-center gap-2">
			<Badge variant={data.hasR2 ? 'default' : 'secondary'}>
				{data.hasR2 ? 'Cloudflare R2' : 'Локальный fallback'}
			</Badge>
			{#if !data.deleteAllowed}
				<Badge variant="outline">R2_ALLOW_DELETE=false</Badge>
			{/if}
		</div>
	</div>

	<Card>
		<CardHeader>
			<CardTitle class="text-base">Библиотека файлов</CardTitle>
			<CardDescription>
				Новые загрузки автоматически группируются по смысловым папкам и не дублируются. Нажмите
				«Синхронизировать R2», чтобы проиндексировать существующие объекты в базу данных.
			</CardDescription>
		</CardHeader>
		<CardContent>
			<MediaLibraryBrowser
				mode="manage"
				isFullAdmin={data.isFullAdmin}
				deleteAllowed={data.deleteAllowed}
			/>
		</CardContent>
	</Card>

	{#if data.isFullAdmin}
		<Card>
			<CardHeader>
				<CardTitle class="flex items-center gap-2 text-base">
					<HardDrive class="h-4 w-4" />
					Очистка неиспользуемых файлов
				</CardTitle>
				<CardDescription>
					Поиск файлов старше 24 часов, на которые не ссылается ни одна таблица контента, настроек
					или пользователей.
				</CardDescription>
			</CardHeader>
			<CardContent class="space-y-3">
				<div class="flex flex-wrap items-center gap-2">
					<select
						class="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
						bind:value={scope}
					>
						<option value="all">Все папки бакета</option>
						<option value="user_uploads">Только avatars/ и broadcasts/</option>
					</select>
					<Button
						type="button"
						variant="outline"
						size="sm"
						disabled={scanning || cleaning}
						onclick={runOrphanScan}
					>
						{#if scanning}
							<Loader2 class="mr-1.5 h-3.5 w-3.5 animate-spin" />
						{/if}
						Найти осиротевшие
					</Button>
					{#if scanResult && scanResult.totalCount > 0}
						<Button
							type="button"
							variant="destructive"
							size="sm"
							disabled={cleaning || !scanResult.deleteAllowed}
							onclick={() => (confirmCleanupOpen = true)}
						>
							<Trash2 class="mr-1.5 h-3.5 w-3.5" />
							Удалить ({scanResult.totalCount})
						</Button>
					{/if}
				</div>

				{#if scanResult}
					<div class="space-y-1.5 rounded-lg border border-border/50 bg-muted/20 p-3 text-xs">
						<p>
							Найдено: <strong>{scanResult.totalCount}</strong> ({formatBytes(
								scanResult.totalBytes
							)}) · avatars: {scanResult.avatarCount}, broadcasts: {scanResult.broadcastCount},
							прочее: {scanResult.otherCount}
							{#if scanResult.truncated}
								<Badge variant="outline" class="ml-1 text-[10px]">выборка неполная</Badge>
							{/if}
						</p>
						{#if scanResult.sampleKeys.length > 0}
							<ul
								class="max-h-36 space-y-0.5 overflow-y-auto font-mono text-[11px] text-muted-foreground"
							>
								{#each scanResult.sampleKeys as sample (sample.key)}
									<li>{sample.key} ({formatBytes(sample.size)})</li>
								{/each}
							</ul>
						{/if}
					</div>
				{/if}
			</CardContent>
		</Card>
	{/if}
</div>

<ConfirmModal
	bind:open={confirmCleanupOpen}
	title="Удалить неиспользуемые файлы?"
	description={`Будет удалено файлов старше ${scanResult?.minAgeHours ?? 24} ч: ${scanResult?.totalCount ?? 0} (${formatBytes(scanResult?.totalBytes ?? 0)}).`}
	confirmLabel="Удалить"
	cancelLabel="Отмена"
	destructive={true}
	onConfirm={runOrphanCleanup}
	onCancel={() => (confirmCleanupOpen = false)}
/>
