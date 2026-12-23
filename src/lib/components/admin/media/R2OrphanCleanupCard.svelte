<script lang="ts">
	import { untrack } from 'svelte';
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
	import { adminToast } from '$lib/components/admin/toast.svelte';
	import { formatBytes } from '$lib/utils/format';

	interface Props {
		defaultScope?: 'all' | 'user_uploads';
		allowScopeSwitch?: boolean;
	}

	let { defaultScope = 'all', allowScopeSwitch = true }: Props = $props();

	let scope = $state<'all' | 'user_uploads'>(untrack(() => defaultScope));
	let scanning = $state(false);
	let cleaning = $state(false);
	let confirmCleanupOpen = $state(false);
	let scanResult = $state<{
		source?: 'r2' | 'local' | 'none';
		scope: string;
		totalCount: number;
		avatarCount: number;
		broadcastCount: number;
		otherCount?: number;
		totalBytes: number;
		truncated: boolean;
		minAgeHours: number;
		deleteAllowed?: boolean;
		sampleKeys: Array<{ key: string; size: number; lastModified: string | null }>;
	} | null>(null);

	function scopeLabel(value: string): string {
		return value === 'user_uploads' ? 'только avatars/ и broadcasts/' : 'все папки бакета';
	}

	function changeScope(next: 'all' | 'user_uploads') {
		if (next === scope) return;
		scope = next;
		scanResult = null;
		confirmCleanupOpen = false;
	}

	function handleScopeChange(event: Event) {
		const next = (event.currentTarget as HTMLSelectElement).value;
		if (next === 'all' || next === 'user_uploads') changeScope(next);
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
		<div class="flex flex-wrap items-center gap-2">
			{#if allowScopeSwitch}
				<select
					class="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
					aria-label="Область сканирования R2"
					value={scope}
					disabled={scanning || cleaning}
					onchange={handleScopeChange}
				>
					<option value="all">Все папки бакета</option>
					<option value="user_uploads">Только avatars/ и broadcasts/</option>
				</select>
			{/if}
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
					disabled={cleaning || scanResult.deleteAllowed === false}
					onclick={() => (confirmCleanupOpen = true)}
				>
					<Trash2 class="mr-1.5 h-3.5 w-3.5" />
					Удалить ({scanResult.totalCount})
				</Button>
			{/if}
		</div>

		{#if scanResult}
			<div class="space-y-2 rounded-xl border border-border/50 bg-muted/20 p-3.5 text-xs">
				{#if scanResult.source === 'r2' && scanResult.deleteAllowed === false}
					<p class="text-amber-600 dark:text-amber-400">
						Удаление в R2 отключено защитой окружения (<code>R2_ALLOW_DELETE=true</code>).
					</p>
				{/if}
				{#if scanResult.source === 'none'}
					<p class="text-muted-foreground">Хранилище не настроено.</p>
				{:else if scanResult.totalCount === 0}
					<p class="font-medium text-emerald-600 dark:text-emerald-400">
						Осиротевших файлов старше {scanResult.minAgeHours} ч не найдено.
					</p>
				{:else}
					<div class="flex flex-wrap items-center justify-between gap-2">
						<p>
							Найдено: <strong>{scanResult.totalCount}</strong> ({formatBytes(
								scanResult.totalBytes
							)}) · avatars: {scanResult.avatarCount}, broadcasts: {scanResult.broadcastCount}{#if typeof scanResult.otherCount === 'number'},
								прочее: {scanResult.otherCount}{/if}
							{#if scanResult.truncated}
								<Badge variant="outline" class="ml-1 text-[10px]">выборка неполная</Badge>
							{/if}
						</p>
					</div>
					{#if scanResult.sampleKeys.length > 0}
						<details class="pt-1">
							<summary
								class="cursor-pointer font-medium text-muted-foreground hover:text-foreground"
							>
								Показать примеры ({scanResult.sampleKeys.length} из {scanResult.totalCount})
							</summary>
							<ul
								class="mt-2 max-h-44 space-y-1 overflow-y-auto overscroll-contain rounded-lg border bg-background/60 p-2 font-mono text-[11px] text-muted-foreground"
							>
								{#each scanResult.sampleKeys as sample (sample.key)}
									<li class="flex items-center justify-between gap-2">
										<span class="truncate">{sample.key}</span>
										<span class="shrink-0">{formatBytes(sample.size)}</span>
									</li>
								{/each}
							</ul>
						</details>
					{/if}
				{/if}
			</div>
		{/if}
	</CardContent>
</Card>

<ConfirmModal
	bind:open={confirmCleanupOpen}
	title="Удалить неиспользуемые файлы?"
	description={`Область: ${scopeLabel(scanResult?.scope ?? scope)}. Будет удалено файлов старше ${scanResult?.minAgeHours ?? 24} ч: ${scanResult?.totalCount ?? 0} (${formatBytes(scanResult?.totalBytes ?? 0)}).`}
	confirmLabel="Удалить"
	cancelLabel="Отмена"
	destructive={true}
	onConfirm={runOrphanCleanup}
	onCancel={() => (confirmCleanupOpen = false)}
/>
