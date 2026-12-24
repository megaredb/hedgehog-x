<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { ArrowRight, Info } from '@lucide/svelte';
	import { decomposeIndexHref, decomposeManifestHref, uiBoardHref } from './links';
	import ManifestInstructions from './ManifestInstructions.svelte';
	import { decomposeManifests, findDecomposeManifest } from './manifests';
	import { isDecomposeKind, manifestKey, type DecomposeKind } from './types';

	let { kind, id }: { kind: string; id: string } = $props();

	const validKind = $derived(isDecomposeKind(kind));
	const otherKind: DecomposeKind = $derived(kind === 'widget' ? 'page' : 'widget');
	const suggestion = $derived(findDecomposeManifest(otherKind, id));
	const anyManifestForId = $derived(decomposeManifests.find((manifest) => manifest.id === id));
</script>

<main class="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 pt-5 pb-16 sm:px-6">
	<nav class="flex flex-wrap items-center gap-2" aria-label="Навигация разложения">
		<a class="dc-back" href={uiBoardHref()}>← к доске</a>
		<a class="dc-back" href={decomposeIndexHref()}>Все манифесты</a>
	</nav>

	<header class="flex flex-col gap-2">
		<p class="dc-kicker">UI/UX BOARD · DECOMPOSE</p>
		<h1 class="text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl">
			Манифест не найден
		</h1>
		<p class="text-sm leading-relaxed text-muted-foreground">
			{#if validKind}
				Для <code class="text-foreground">{kind}/{id}</code> в реестре разложения пока нет записи.
			{:else}
				Сегмент <code class="text-foreground">kind = «{kind}»</code> не поддерживается: маршрут
				понимает только <code class="text-foreground">widget</code> и
				<code class="text-foreground">page</code>.
			{/if}
		</p>
	</header>

	<section
		class="flex flex-col gap-3 rounded-2xl border border-dashed border-border bg-card/60 p-4 sm:p-5"
	>
		<div class="flex items-start gap-2.5">
			<Info class="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
			<div class="flex min-w-0 flex-col gap-1.5 text-xs leading-relaxed text-muted-foreground">
				<p>
					Запрошено: <code class="text-foreground">kind</code> =
					<code class="text-foreground">{kind}</code>, <code class="text-foreground">id</code> =
					<code class="text-foreground">{id}</code>.
				</p>
				{#if suggestion}
					<p>
						Манифест с таким id есть в другом kind: <a
							class="dc-inline-link"
							href={decomposeManifestHref(suggestion)}>{suggestion.kind}/{suggestion.id}</a
						>.
					</p>
				{/if}
				{#if anyManifestForId}
					<p>
						Запись с <code class="text-foreground">id = «{id}»</code> существует как
						<a class="dc-inline-link" href={decomposeManifestHref(anyManifestForId)}
							>{anyManifestForId.kind}/{anyManifestForId.id}</a
						>.
					</p>
				{/if}
				<p>
					Если сущность ещё не разложена — добавьте манифест по инструкции ниже. Доступные манифесты
					перечислены ниже и на
					<a class="dc-inline-link" href={decomposeIndexHref()}>странице индекса</a>.
				</p>
			</div>
		</div>
	</section>

	<section class="flex flex-col gap-2">
		<h2 class="text-base font-extrabold tracking-tight">
			Есть в реестре
			<span class="ml-1 text-xs font-medium text-muted-foreground">
				{decomposeManifests.length}
			</span>
		</h2>
		<ul class="grid gap-2 sm:grid-cols-2">
			{#each decomposeManifests as manifest (manifestKey(manifest.kind, manifest.id))}
				<li>
					<a
						href={decomposeManifestHref(manifest)}
						class="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 no-underline transition hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
					>
						<span class="min-w-0">
							<span class="block truncate text-xs font-bold text-foreground">
								{manifest.title}
							</span>
							<code class="text-[10px] text-muted-foreground">
								{manifest.kind}/{manifest.id}
							</code>
						</span>
						<ArrowRight class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
					</a>
				</li>
			{/each}
		</ul>
	</section>

	<ManifestInstructions />
</main>
