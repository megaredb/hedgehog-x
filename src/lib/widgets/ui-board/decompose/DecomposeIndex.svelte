<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { ArrowRight } from '@lucide/svelte';
	import LayerBadge from './LayerBadge.svelte';
	import ManifestInstructions from './ManifestInstructions.svelte';
	import { decomposeHref, decomposeManifestHref, uiBoardHref } from './links';
	import { decomposeManifests, listDecomposeManifests, manifestChildrenOf } from './manifests';
	import { manifestKey, type DecomposeKind } from './types';

	const groups: Array<{ kind: DecomposeKind; title: string; lead: string }> = [
		{ kind: 'widget', title: 'Виджеты', lead: 'Живые компоненты, их части и вложенные виджеты.' },
		{
			kind: 'page',
			title: 'Страницы',
			lead: 'Собранные страницы: каркас, слоты и вложенные виджеты.'
		}
	];

	const partCount = decomposeManifests.reduce((sum, manifest) => sum + manifest.parts.length, 0);
	const widgetCount = listDecomposeManifests('widget').length;
	const pageCount = listDecomposeManifests('page').length;
	const pendingWidgetIds = ['book-summary', 'audio-player'].filter(
		(id) => !decomposeManifests.some((manifest) => manifest.kind === 'widget' && manifest.id === id)
	);
</script>

<svelte:head>
	<title>Разложение — UI/UX Board</title>
</svelte:head>

<div class="dc-root">
	<main class="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pt-5 pb-16 sm:px-6">
		<nav class="flex flex-wrap items-center gap-2" aria-label="Навигация разложения">
			<a class="dc-back" href={uiBoardHref()}>← к доске</a>
			<span class="dc-pill ml-auto">dev-only · admin/author</span>
		</nav>

		<header class="flex flex-col gap-2">
			<p class="dc-kicker">UI/UX BOARD · DECOMPOSE</p>
			<h1 class="text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl">
				Разложение виджетов и страниц
			</h1>
			<p class="max-w-3xl text-sm leading-relaxed text-muted-foreground">
				Манифест собирает живой компонент, его части и связи. Откройте запись, чтобы увидеть живой
				компонент, сетку частей и вложенные табы дочерних виджетов.
			</p>
			<div class="flex flex-wrap gap-1.5">
				<span class="dc-pill"><b>{decomposeManifests.length}</b> манифестов</span>
				<span class="dc-pill"><b>{partCount}</b> частей</span>
				<span class="dc-pill">{widgetCount} widget · {pageCount} page</span>
			</div>
		</header>

		{#each groups as group (group.kind)}
			{@const items = listDecomposeManifests(group.kind)}
			<section class="flex flex-col gap-3" aria-labelledby={'dc-index-' + group.kind}>
				<div class="flex flex-wrap items-baseline justify-between gap-2">
					<h2 id={'dc-index-' + group.kind} class="text-lg font-extrabold tracking-tight">
						{group.title}
						<span class="ml-1 text-xs font-medium text-muted-foreground">{items.length}</span>
					</h2>
					<code class="text-[11px] text-muted-foreground">kind: '{group.kind}'</code>
				</div>
				<p class="text-xs text-muted-foreground">{group.lead}</p>
				<ul class="grid gap-3 sm:grid-cols-2">
					{#each items as manifest (manifestKey(manifest.kind, manifest.id))}
						{@const children = manifestChildrenOf(manifest).length}
						<li>
							<a
								href={decomposeManifestHref(manifest)}
								class="flex h-full flex-col gap-2 rounded-2xl border border-border bg-card p-4 no-underline transition hover:border-primary/50 hover:bg-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
							>
								<div class="flex items-start justify-between gap-2">
									<LayerBadge layer={manifest.layer} />
									<code class="text-[10px] text-muted-foreground">
										{manifest.kind}/{manifest.id}
									</code>
								</div>
								<h3 class="text-base leading-tight font-extrabold text-foreground">
									{manifest.title}
								</h3>
								<p class="text-[11px] text-muted-foreground">
									{manifest.parts.length} частей · {children} вложенных ·
									{manifest.links?.length ?? 0} связей
								</p>
								<span
									class="mt-auto inline-flex items-center gap-1 text-[11px] font-semibold text-primary"
								>
									Открыть разложение
									<ArrowRight class="size-3" aria-hidden="true" />
								</span>
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/each}

		{#if pendingWidgetIds.length > 0}
			<section
				class="flex flex-col gap-2 rounded-2xl border border-dashed border-border bg-card/50 p-4"
			>
				<h2 class="text-sm font-extrabold">Ещё не разложены — так выглядит пустое состояние</h2>
				<p class="text-xs leading-relaxed text-muted-foreground">
					Эти id упомянуты в задаче этапа, но манифеста для них пока нет: маршрут покажет понятное
					сообщение и инструкцию, куда добавить запись.
				</p>
				<div class="flex flex-wrap gap-1.5">
					{#each pendingWidgetIds as id (id)}
						<a href={decomposeHref('widget', id)} class="dc-back">
							<code>widget/{id}</code>
						</a>
					{/each}
				</div>
			</section>
		{/if}

		<ManifestInstructions />
	</main>
</div>
