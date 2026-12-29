<script lang="ts">
	import { Badge } from '$lib/shared/ui/badge';
	import { formatBytes } from '$lib/shared/lib/utils';
	import type { OrphanScanResult } from './r2-orphan';

	let { result }: { result: OrphanScanResult } = $props();
</script>

<div class="space-y-2 rounded-xl border border-border/50 bg-muted/20 p-3.5 text-xs">
	{#if result.source === 'r2' && result.deleteAllowed === false}
		<p class="text-warning-600 dark:text-warning-400">
			Удаление в R2 отключено защитой окружения (<code>R2_ALLOW_DELETE=true</code>).
		</p>
	{/if}
	{#if result.source === 'none'}
		<p class="text-muted-foreground">Хранилище не настроено.</p>
	{:else if result.totalCount === 0}
		<p class="font-medium text-success-600 dark:text-success-400">
			Осиротевших файлов старше {result.minAgeHours} ч не найдено.
		</p>
	{:else}
		<div class="flex flex-wrap items-center justify-between gap-2">
			<p>
				Найдено: <strong>{result.totalCount}</strong> ({formatBytes(result.totalBytes)}) · avatars: {result.avatarCount},
				broadcasts: {result.broadcastCount}{#if typeof result.otherCount === 'number'}, прочее: {result.otherCount}{/if}
				{#if result.truncated}
					<Badge variant="outline" class="ml-1 text-[10px]">выборка неполная</Badge>
				{/if}
			</p>
		</div>
		{#if result.sampleKeys.length > 0}
			<details class="pt-1">
				<summary class="cursor-pointer font-medium text-muted-foreground hover:text-foreground">
					Показать примеры ({result.sampleKeys.length} из {result.totalCount})
				</summary>
				<ul
					class="mt-2 max-h-44 space-y-1 overflow-y-auto overscroll-contain rounded-lg border bg-background/60 p-2 font-mono text-[11px] text-muted-foreground"
				>
					{#each result.sampleKeys as sample (sample.key)}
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
