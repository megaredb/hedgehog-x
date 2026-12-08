<script lang="ts">
	import { resolve } from '$app/paths';
	import { pageTitle } from '$lib/constants/brand';
	import { ArrowLeft, Radio } from '@lucide/svelte';
	import BroadcastForm from '$lib/components/broadcasts/BroadcastForm.svelte';
	import { Button } from '$lib/components/ui/button';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head
	><title
		>{data.editing ? pageTitle('Редактировать трансляцию') : pageTitle('Новая трансляция')}</title
	></svelte:head
>

<div class="layout-content max-w-3xl space-y-6 py-8 md:py-12">
	<a
		href={resolve('/broadcasts')}
		class="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition hover:text-foreground"
	>
		<ArrowLeft class="h-3.5 w-3.5" /> К трансляциям
	</a>

	<header class="space-y-2">
		<div
			class="inline-flex items-center gap-2 rounded-full border border-red-500/20 bg-red-500/10 px-3 py-1 text-[11px] font-bold tracking-wide text-red-500 uppercase"
		>
			<Radio class="h-3.5 w-3.5" />
			Эфир сообщества
		</div>
		<h1 class="text-3xl font-extrabold tracking-tight md:text-4xl">
			{data.editing ? 'Редактировать трансляцию' : 'Создать трансляцию'}
		</h1>
		<p class="max-w-xl text-sm leading-relaxed text-muted-foreground">
			Выберите опубликованную главу — слушатели услышат её аудио синхронно с вами. Вы сможете
			ставить паузу, перематывать и показывать иллюстрации всем зрителям.
		</p>
	</header>

	{#if data.hasActive}
		<div class="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5">
			<p class="text-sm font-semibold">У вас уже есть активная или запланированная трансляция.</p>
			<p class="mt-1 text-xs text-muted-foreground">
				Одновременно можно вести только один эфир. Завершите текущий или отмените запланированный —
				после этого создание снова станет доступно.
			</p>
			<Button href={resolve('/broadcasts')} variant="outline" size="sm" class="mt-3">
				К моим трансляциям
			</Button>
		</div>
	{:else}
		<div class="rounded-2xl border border-border/60 bg-card/50 p-5 md:p-6">
			<BroadcastForm
				library={data.library}
				editing={data.editing}
				coverOptions={data.coverOptions}
				coverUploadsEnabled={data.coverUploadsEnabled}
				coverMaxBytes={data.coverMaxBytes}
			/>
		</div>
	{/if}

	<div class="rounded-2xl border border-border/60 bg-muted/20 p-4">
		<p class="text-xs font-semibold">Что будет доступно в эфире</p>
		<ul class="mt-2 space-y-1 text-xs text-muted-foreground">
			<li>• аудио выбранной главы и синхронное прослушивание;</li>
			<li>• пауза и перемотка для всех слушателей;</li>
			<li>• показ иллюстраций главы в любой момент;</li>
			<li>• чат с возможностью удалять сообщения;</li>
			<li>• запись эфира в «Записях», если оставить галочку.</li>
		</ul>
	</div>
</div>
