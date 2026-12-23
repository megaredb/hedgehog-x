<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { adminTitle } from '$lib/shared/constants';
	import { strings } from '$lib/shared/constants';
	import { adminStrings } from '$lib/shared/constants';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { PaginationBar, buildPaginationHref } from '$lib/shared/ui/pagination';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import {
		Bug,
		CheckCircle2,
		ExternalLink,
		ImageOff,
		RotateCcw,
		Server,
		Smartphone,
		Trash2
	} from '@lucide/svelte';
	import type { AdminErrorsPageData } from '$lib/server/admin-errors-page';

	let { data }: { data: AdminErrorsPageData & { isFullAdmin: boolean } } = $props();

	let confirmAction = $state<'clearResolved' | 'clearAll' | null>(null);
	let confirmSubmitting = $state(false);
	let hiddenClearResolvedForm = $state<HTMLFormElement | null>(null);
	let hiddenClearAllForm = $state<HTMLFormElement | null>(null);

	function updateQuery(patch: Record<string, string | null>) {
		const params = new SvelteURLSearchParams(window.location.search);
		for (const [k, v] of Object.entries(patch)) {
			if (!v) params.delete(k);
			else params.set(k, v);
		}
		const query = params.toString();
		void goto(resolve('/admin/errors') + (query ? `?${query}` : ''), {
			noScroll: true,
			keepFocus: true
		});
	}

	function goToPage(nextPage: number) {
		void goto(buildPaginationHref(resolve('/admin/errors'), window.location.href, nextPage), {
			noScroll: true,
			keepFocus: true
		});
	}

	function isOpenableUrl(raw: string | null): boolean {
		if (!raw) return false;
		return (
			(raw.startsWith('/') && !raw.startsWith('//')) ||
			raw.startsWith('https://') ||
			raw.startsWith('http://')
		);
	}

	function formatDateTime(value: Date | string | null): string {
		if (!value) return '—';
		const date = new Date(value);
		if (Number.isNaN(date.getTime())) return '—';
		return new Intl.DateTimeFormat('ru-RU', {
			day: '2-digit',
			month: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit'
		}).format(date);
	}
</script>

<svelte:head><title>{adminTitle(adminStrings.navErrors)}</title></svelte:head>

<div class="space-y-6">
	<header class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
		<div>
			<h1 class="text-2xl font-bold tracking-tight">{adminStrings.errorsTitle}</h1>
			<p class="mt-1 text-sm text-muted-foreground">
				{adminStrings.errorsSubtitle}
			</p>
		</div>
		{#if data.isFullAdmin}
			<div class="flex flex-wrap gap-2">
				{#if data.counts.resolved > 0}
					<Button
						type="button"
						variant="outline"
						size="sm"
						onclick={() => (confirmAction = 'clearResolved')}
					>
						{adminStrings.deleteResolvedBtn(data.counts.resolved)}
					</Button>
				{/if}
				<Button
					type="button"
					variant="destructive"
					size="sm"
					disabled={data.counts.open + data.counts.resolved === 0}
					onclick={() => (confirmAction = 'clearAll')}
				>
					<Trash2 class="mr-1.5 h-3.5 w-3.5" />
					{adminStrings.clearAllBtn}
				</Button>
			</div>
		{/if}
	</header>

	<div class="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
		<Card size="sm">
			<CardHeader class="px-3 py-2 sm:px-4 sm:py-3">
				<CardDescription class="text-xs sm:text-sm">{adminStrings.openErrorsCard}</CardDescription>
				<CardTitle class="text-xl sm:text-2xl">{data.counts.open}</CardTitle>
			</CardHeader>
		</Card>
		<Card size="sm">
			<CardHeader class="px-3 py-2 sm:px-4 sm:py-3">
				<CardDescription class="text-xs sm:text-sm">{adminStrings.serverOpenCard}</CardDescription>
				<CardTitle class="flex items-center gap-2 text-xl sm:text-2xl">
					<Server class="h-4 w-4 text-primary" />
					{data.counts.serverOpen}
				</CardTitle>
			</CardHeader>
		</Card>
		<Card size="sm">
			<CardHeader class="px-3 py-2 sm:px-4 sm:py-3">
				<CardDescription class="text-xs sm:text-sm">{adminStrings.clientOpenCard}</CardDescription>
				<CardTitle class="flex items-center gap-2 text-xl sm:text-2xl">
					<Smartphone class="h-4 w-4 text-amber-500" />
					{data.counts.clientOpen}
				</CardTitle>
			</CardHeader>
		</Card>
		<Card size="sm">
			<CardHeader class="px-3 py-2 sm:px-4 sm:py-3">
				<CardDescription class="text-xs sm:text-sm">{adminStrings.mediaOpenCard}</CardDescription>
				<CardTitle class="flex items-center gap-2 text-xl sm:text-2xl">
					<ImageOff class="h-4 w-4 text-rose-500" />
					{data.counts.mediaOpen}
				</CardTitle>
			</CardHeader>
		</Card>
		<Card size="sm">
			<CardHeader class="px-3 py-2 sm:px-4 sm:py-3">
				<CardDescription class="text-xs sm:text-sm"
					>{adminStrings.resolvedErrorsCard}</CardDescription
				>
				<CardTitle class="text-xl text-emerald-600 sm:text-2xl dark:text-emerald-400">
					{data.counts.resolved}
				</CardTitle>
			</CardHeader>
		</Card>
	</div>

	<Card class="border-border/60">
		<CardContent class="flex flex-wrap items-center justify-between gap-3 py-3">
			<div class="flex flex-wrap items-center gap-1.5">
				<span class="mr-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
					>{adminStrings.statusFilterLabel}</span
				>
				{#each [{ value: 'open', label: adminStrings.statusOpen }, { value: 'resolved', label: adminStrings.statusResolved }, { value: 'all', label: adminStrings.filterAll }] as tab (tab.value)}
					<button
						type="button"
						class="rounded-md px-2.5 py-1 text-xs font-medium transition {data.filters.status ===
						tab.value
							? 'bg-foreground text-background'
							: 'text-muted-foreground hover:bg-muted hover:text-foreground'}"
						onclick={() => updateQuery({ status: tab.value, page: '1' })}
					>
						{tab.label}
					</button>
				{/each}
			</div>

			<div class="flex flex-wrap items-center gap-1.5">
				<span class="mr-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
					>{adminStrings.sourceFilterLabel}</span
				>
				{#each [{ value: 'all', label: adminStrings.filterAll }, { value: 'server', label: adminStrings.sourceServer }, { value: 'client', label: adminStrings.sourceClient }, { value: 'media', label: adminStrings.sourceMedia }] as tab (tab.value)}
					<button
						type="button"
						class="rounded-md px-2.5 py-1 text-xs font-medium transition {data.filters.source ===
						tab.value
							? 'bg-primary text-primary-foreground'
							: 'text-muted-foreground hover:bg-muted hover:text-foreground'}"
						onclick={() =>
							updateQuery({ source: tab.value === 'all' ? null : tab.value, page: '1' })}
					>
						{tab.label}
					</button>
				{/each}
			</div>
		</CardContent>
	</Card>

	<Card class="border-border/60">
		<CardHeader class="pb-3">
			<CardTitle class="flex items-center gap-2 text-base">
				<Bug class="h-4 w-4 text-primary" />
				{adminStrings.entriesCount(data.totalItems)}
			</CardTitle>
		</CardHeader>
		<CardContent class="space-y-3">
			{#if data.logs.length === 0}
				<div class="py-10 text-center text-sm text-muted-foreground">
					{adminStrings.noErrorsForFilters}
				</div>
			{:else}
				{#each data.logs as entry (entry.id)}
					<div class="space-y-2 rounded-lg border border-border/70 p-3">
						<div class="flex flex-wrap items-start justify-between gap-2">
							<div class="min-w-0 flex-1 space-y-1">
								<div class="flex flex-wrap items-center gap-1.5">
									<Badge
										variant={entry.source === 'server'
											? 'destructive'
											: entry.source === 'media'
												? 'outline'
												: 'secondary'}
										class={entry.source === 'media'
											? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
											: ''}
									>
										{entry.source === 'server'
											? 'SERVER'
											: entry.source === 'media'
												? 'MEDIA'
												: 'CLIENT'}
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
											class="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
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
										{#if entry.source === 'media' && isOpenableUrl(entry.url)}
											<a
												href={entry.url}
												target="_blank"
												rel="noopener noreferrer"
												class="ml-1 inline-flex items-center gap-0.5 text-primary underline-offset-2 hover:underline"
											>
												{adminStrings.openFileLink}
												<ExternalLink class="h-3 w-3" />
											</a>
										{/if} ·
									{/if}
									{#if entry.userName}{adminStrings.userPrefix} {entry.userName} ·
									{/if}
									{adminStrings.lastSeenPrefix}
									{formatDateTime(entry.lastSeenAt)} ({adminStrings.firstSeenPrefix}
									{formatDateTime(entry.firstSeenAt)})
								</p>
							</div>
							<div class="flex shrink-0 items-center gap-1.5">
								{#if !entry.resolvedAt}
									<form method="POST" action="?/resolve" use:enhance>
										<input type="hidden" name="id" value={entry.id} />
										<Button type="submit" size="sm" variant="outline" class="gap-1">
											<CheckCircle2 class="h-3.5 w-3.5 text-emerald-600" />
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

						{#if entry.stack || entry.userAgent}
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
				{/each}
			{/if}

			{#if data.totalItems > data.pageSize}
				<PaginationBar
					totalItems={data.totalItems}
					page={data.currentPage}
					pageSize={data.pageSize}
					onPageChange={goToPage}
				/>
			{/if}
		</CardContent>
	</Card>
</div>

<form
	bind:this={hiddenClearResolvedForm}
	method="POST"
	action="?/clearResolved"
	use:enhance={() => {
		confirmSubmitting = true;
		return async ({ update }) => {
			await update();
			confirmSubmitting = false;
			confirmAction = null;
		};
	}}
	class="hidden"
></form>
<form
	bind:this={hiddenClearAllForm}
	method="POST"
	action="?/clearAll"
	use:enhance={() => {
		confirmSubmitting = true;
		return async ({ update }) => {
			await update();
			confirmSubmitting = false;
			confirmAction = null;
		};
	}}
	class="hidden"
></form>

<ConfirmModal
	open={confirmAction !== null}
	title={confirmAction === 'clearAll'
		? adminStrings.clearAllErrorsTitle
		: adminStrings.clearResolvedErrorsTitle}
	description={confirmAction === 'clearAll'
		? adminStrings.clearAllErrorsDesc
		: adminStrings.clearResolvedErrorsDesc}
	confirmLabel={strings.common.delete}
	destructive={true}
	confirming={confirmSubmitting}
	onConfirm={() => {
		if (confirmAction === 'clearAll') hiddenClearAllForm?.requestSubmit();
		else if (confirmAction === 'clearResolved') hiddenClearResolvedForm?.requestSubmit();
	}}
	onCancel={() => {
		if (!confirmSubmitting) confirmAction = null;
	}}
/>
