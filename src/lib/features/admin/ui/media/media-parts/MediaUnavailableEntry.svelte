<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { enhance } from '$app/forms';
	import { CheckCircle2, ExternalLink, Trash2 } from '@lucide/svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { adminStrings } from '$lib/shared/constants';
	import { isOpenableUrl } from '$lib/shared/lib/utils';
	import { formatMediaDateTime } from './media-library';
	import type { MediaUnavailableEntryData } from './media-unavailable';

	let { entry }: { entry: MediaUnavailableEntryData } = $props();
</script>

<div class="space-y-2 rounded-lg border border-border/70 p-3">
	<div class="flex flex-wrap items-start justify-between gap-2">
		<div class="min-w-0 flex-1 space-y-1">
			<div class="flex flex-wrap items-center gap-1.5">
				{#if entry.method}
					<Badge
						variant="outline"
						class="border-rose-500/40 bg-rose-500/10 font-mono text-[11px] text-rose-700 dark:text-rose-300"
					>
						{entry.method}
					</Badge>
				{/if}
				{#if entry.status}
					<Badge variant="outline" class="font-mono text-[11px]">{entry.status}</Badge>
				{/if}
				<Badge variant="outline" class="font-mono text-[11px]">
					x{entry.occurrences}
				</Badge>
			</div>
			<p class="text-sm font-medium break-all">
				{#if entry.url}
					<code>{entry.url}</code>
					{#if isOpenableUrl(entry.url)}
						<a
							href={entry.url}
							target="_blank"
							rel="noopener noreferrer"
							class="ml-1.5 inline-flex items-center gap-0.5 text-xs font-normal text-primary underline-offset-2 hover:underline"
						>
							{adminStrings.openFileLink}
							<ExternalLink class="h-3 w-3" />
						</a>
					{/if}
				{:else}
					{entry.message}
				{/if}
			</p>
			<p class="text-xs text-muted-foreground">
				{#if entry.route}{adminStrings.routePrefix} <code>{entry.route}</code> ·
				{/if}
				{#if entry.userName}{adminStrings.userPrefix} {entry.userName} ·
				{/if}
				{adminStrings.lastSeenPrefix}
				{formatMediaDateTime(entry.lastSeenAt)}
			</p>
		</div>
		<div class="flex shrink-0 items-center gap-1.5">
			<form method="POST" action="?/resolveUnavailable" use:enhance>
				<input type="hidden" name="id" value={entry.id} />
				<Button type="submit" size="sm" variant="outline" class="gap-1">
					<CheckCircle2 class="h-3.5 w-3.5 text-success-600" />
					{adminStrings.resolveBtn}
				</Button>
			</form>
			<form method="POST" action="?/deleteUnavailable" use:enhance>
				<input type="hidden" name="id" value={entry.id} />
				<Button
					type="submit"
					size="icon-sm"
					variant="ghost"
					class="text-muted-foreground hover:text-destructive"
					aria-label={adminStrings.deleteEntryAria}
				>
					<Trash2 class="h-3.5 w-3.5" />
				</Button>
			</form>
		</div>
	</div>
	{#if entry.stack}
		<details class="rounded-md border border-border/50 bg-muted/20 px-2.5 py-1.5 text-xs">
			<summary class="cursor-pointer font-medium text-muted-foreground select-none">
				Проверенные адреса и детали
			</summary>
			<pre
				class="mt-1.5 overflow-x-auto text-[11px] leading-relaxed break-all whitespace-pre-wrap">{entry.stack}</pre>
		</details>
	{/if}
</div>
