<script lang="ts">
	import { enhance } from '$app/forms';
	import { adminStrings } from '$lib/shared/constants';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { CheckCircle2, ExternalLink, RotateCcw, Trash2 } from '@lucide/svelte';
	import {
		canOpenErrorFile,
		errorEntryHasDetails,
		errorSourceBadgeClass,
		errorSourceBadgeVariant,
		errorSourceLabel,
		formatErrorDateTime,
		type ErrorLogEntry
	} from './errors-view';

	let { entry }: { entry: ErrorLogEntry } = $props();
</script>

<div class="space-y-2 rounded-lg border border-border/70 p-3">
	<div class="flex flex-wrap items-start justify-between gap-2">
		<div class="min-w-0 flex-1 space-y-1">
			<div class="flex flex-wrap items-center gap-1.5">
				<Badge
					variant={errorSourceBadgeVariant(entry.source)}
					class={errorSourceBadgeClass(entry.source)}
				>
					{errorSourceLabel(entry.source)}
				</Badge>
				{#if entry.status}
					<Badge variant="outline" class="font-mono text-[11px]">{entry.status}</Badge>
				{/if}
				{#if entry.method}
					<Badge variant="outline" class="font-mono text-[11px]">{entry.method}</Badge>
				{/if}
				<Badge variant="outline" class="font-mono text-[11px]">
					x{entry.occurrences}
				</Badge>
				{#if entry.resolvedAt}
					<Badge
						variant="secondary"
						class="bg-success-500/15 text-success-700 dark:text-success-300"
					>
						{adminStrings.resolvedBadge}
					</Badge>
				{/if}
			</div>
			<p class="text-sm font-semibold break-words">{entry.message}</p>
			<p class="text-xs break-all text-muted-foreground">
				{#if entry.route}{adminStrings.routePrefix} <code>{entry.route}</code> ·
				{/if}
				{#if entry.url}URL: <code>{entry.url}</code>
					{#if canOpenErrorFile(entry)}
						<!-- eslint-disable svelte/no-navigation-without-resolve -- URL from the diagnostic log, validated by canOpenErrorFile -->
						<a
							href={entry.url}
							target="_blank"
							rel="noopener noreferrer"
							class="ml-1 inline-flex items-center gap-0.5 text-primary underline-offset-2 hover:underline"
						>
							{adminStrings.openFileLink}
							<ExternalLink class="h-3 w-3" />
						</a>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					{/if} ·
				{/if}
				{#if entry.userName}{adminStrings.userPrefix} {entry.userName} ·
				{/if}
				{adminStrings.lastSeenPrefix}
				{formatErrorDateTime(entry.lastSeenAt)} ({adminStrings.firstSeenPrefix}
				{formatErrorDateTime(entry.firstSeenAt)})
			</p>
		</div>
		<div class="flex shrink-0 items-center gap-1.5">
			{#if !entry.resolvedAt}
				<form method="POST" action="?/resolve" use:enhance>
					<input type="hidden" name="id" value={entry.id} />
					<Button type="submit" size="sm" variant="outline" class="gap-1">
						<CheckCircle2 class="h-3.5 w-3.5 text-success-600" />
						{adminStrings.resolveBtn}
					</Button>
				</form>
			{:else}
				<form method="POST" action="?/reopen" use:enhance>
					<input type="hidden" name="id" value={entry.id} />
					<Button type="submit" size="sm" variant="outline" class="gap-1">
						<RotateCcw class="h-3.5 w-3.5" />
						{adminStrings.reopenBtn}
					</Button>
				</form>
			{/if}
			<form method="POST" action="?/deleteOne" use:enhance>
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

	{#if errorEntryHasDetails(entry)}
		<details class="rounded-md border border-border/50 bg-muted/20 px-2.5 py-1.5 text-xs">
			<summary class="cursor-pointer font-medium text-muted-foreground select-none">
				{adminStrings.detailsStackTrace}
			</summary>
			{#if entry.userAgent}
				<p class="mt-1.5 text-[11px] break-all text-muted-foreground">
					UA: {entry.userAgent}
				</p>
			{/if}
			{#if entry.stack}
				<pre
					class="mt-2 overflow-x-auto text-[11px] leading-relaxed break-all whitespace-pre-wrap">{entry.stack}</pre>
			{/if}
		</details>
	{/if}
</div>
