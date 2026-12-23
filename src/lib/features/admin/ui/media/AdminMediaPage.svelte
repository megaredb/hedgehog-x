<script lang="ts">
	import type { AdminMediaPageData } from '$lib/server/admin-media-page';
	type PageData = AdminMediaPageData & { isFullAdmin: boolean };
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { adminTitle } from '$lib/shared/constants';
	import { adminStrings } from '$lib/shared/constants';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import MediaLibraryBrowser from '$lib/features/admin/ui/media/MediaLibraryBrowser.svelte';
	import R2OrphanCleanupCard from '$lib/features/admin/ui/media/R2OrphanCleanupCard.svelte';
	import { CheckCircle2, ExternalLink, ImageOff, Trash2 } from '@lucide/svelte';

	let { data }: { data: PageData } = $props();
	let showUnavailable = $state(false);

	function formatDateTime(value: Date | string | null): string {
		if (!value) return '—';
		const date = new Date(value);
		if (Number.isNaN(date.getTime())) return '—';
		return new Intl.DateTimeFormat('ru-RU', {
			day: '2-digit',
			month: '2-digit',
			hour: '2-digit',
			minute: '2-digit'
		}).format(date);
	}

	function isOpenableUrl(raw: string | null): boolean {
		if (!raw) return false;
		return (
			(raw.startsWith('/') && !raw.startsWith('//')) ||
			raw.startsWith('https://') ||
			raw.startsWith('http://')
		);
	}
</script>

<svelte:head>
	<title>{adminTitle(adminStrings.mediaTitle)}</title>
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

	<Card class={data.unavailableMediaCount > 0 ? 'border-rose-500/40' : 'border-border/60'}>
		<CardHeader class="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
			<div class="min-w-0">
				<CardTitle class="flex flex-wrap items-center gap-2 text-sm">
					<ImageOff
						class="h-4 w-4 {data.unavailableMediaCount > 0
							? 'text-rose-500'
							: 'text-muted-foreground'}"
					/>
					{adminStrings.mediaUnavailableTitle}
					<Badge variant={data.unavailableMediaCount > 0 ? 'destructive' : 'secondary'}>
						{data.unavailableMediaCount}
					</Badge>
				</CardTitle>
				<CardDescription class="mt-0.5 text-xs">
					{adminStrings.mediaUnavailableDesc}
				</CardDescription>
			</div>
			<div class="flex shrink-0 flex-wrap items-center gap-1.5">
				{#if data.unavailableMedia.length > 0}
					<Button
						type="button"
						variant="outline"
						size="sm"
						aria-expanded={showUnavailable}
						aria-controls={showUnavailable ? 'media-unavailable-list' : undefined}
						onclick={() => (showUnavailable = !showUnavailable)}
					>
						{showUnavailable
							? adminStrings.mediaUnavailableHide
							: adminStrings.mediaUnavailableShow}
					</Button>
				{/if}
				<Button
					href="{resolve('/admin/errors')}?source=media&status=open"
					variant="ghost"
					size="sm"
					class="shrink-0"
				>
					{adminStrings.mediaUnavailableAllLink}
				</Button>
			</div>
		</CardHeader>
		{#if showUnavailable && data.unavailableMedia.length > 0}
			<CardContent id="media-unavailable-list" class="space-y-2.5 border-t border-border/50 pt-3">
				{#each data.unavailableMedia as entry (entry.id)}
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
									{formatDateTime(entry.lastSeenAt)}
								</p>
							</div>
							<div class="flex shrink-0 items-center gap-1.5">
								<form method="POST" action="?/resolveUnavailable" use:enhance>
									<input type="hidden" name="id" value={entry.id} />
									<Button type="submit" size="sm" variant="outline" class="gap-1">
										<CheckCircle2 class="h-3.5 w-3.5 text-emerald-600" />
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
				{/each}
				{#if data.unavailableMediaCount > data.unavailableMedia.length}
					<p class="text-xs text-muted-foreground">
						{adminStrings.mediaUnavailableMore(
							data.unavailableMedia.length,
							data.unavailableMediaCount
						)}
					</p>
				{/if}
			</CardContent>
		{:else if data.unavailableMedia.length === 0}
			<CardContent class="pt-0">
				<p class="text-xs text-muted-foreground">{adminStrings.mediaUnavailableEmpty}</p>
			</CardContent>
		{/if}
	</Card>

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
		<R2OrphanCleanupCard defaultScope="all" allowScopeSwitch={true} />
	{/if}
</div>
