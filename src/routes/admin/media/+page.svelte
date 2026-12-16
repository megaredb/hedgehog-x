<script lang="ts">
	import { Badge } from '$lib/components/ui/badge';
	import {
		Card,
		CardContent,
		CardDescription,
		CardHeader,
		CardTitle
	} from '$lib/components/ui/card';
	import MediaLibraryBrowser from '$lib/components/admin/media/MediaLibraryBrowser.svelte';
	import R2OrphanCleanupCard from '$lib/components/admin/media/R2OrphanCleanupCard.svelte';

	let { data } = $props();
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
		<R2OrphanCleanupCard defaultScope="all" allowScopeSwitch={true} />
	{/if}
</div>
