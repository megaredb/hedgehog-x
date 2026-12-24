<script lang="ts">
	/* eslint-disable svelte/no-navigation-without-resolve */
	import { tick, untrack } from 'svelte';
	import { ArrowLeft, ArrowRight, Info, Link2, ListTree } from '@lucide/svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import * as Tabs from '$lib/shared/ui/tabs';
	import DecomposeNode from './DecomposeNode.svelte';
	import LayerBadge from './LayerBadge.svelte';
	import { decomposeManifestHref } from './links';
	import {
		findDecomposeManifestByKey,
		incomingDecomposeLinks,
		manifestChildrenOf,
		manifestParentOf
	} from './manifests';
	import {
		LAYER_ORDER,
		manifestKey,
		type DecomposeManifest,
		type DecomposeNodeView
	} from './types';

	type TopTab = 'live' | 'parts' | 'relations';

	let { manifest }: { manifest: DecomposeManifest } = $props();

	const Live = $derived(manifest.live);
	const parentManifest = $derived(manifestParentOf(manifest));
	const nestedChildren = $derived(manifestChildrenOf(manifest));
	const incoming = $derived(incomingDecomposeLinks(manifest));
	const partById = $derived(new Map(manifest.parts.map((part) => [part.id, part])));
	const layers = $derived(
		LAYER_ORDER.filter((layer) => manifest.parts.some((part) => part.layer === layer))
	);

	let activeTab = $state<TopTab>('live');
	let layerFilter = $state('all');
	// The page keys this component by manifest, so the first nested child is only an initial value.
	let activeChild = $state(
		untrack(() =>
			nestedChildren[0] ? manifestKey(nestedChildren[0].kind, nestedChildren[0].id) : ''
		)
	);

	const filteredParts = $derived(
		layerFilter === 'all'
			? manifest.parts
			: manifest.parts.filter((part) => part.layer === layerFilter)
	);

	function resolveNode(owner: DecomposeManifest, id: string): DecomposeNodeView {
		const target = findDecomposeManifestByKey(id);
		if (target) {
			return {
				id,
				label: target.title,
				kind: 'manifest',
				layer: target.layer,
				href: decomposeManifestHref(target)
			};
		}
		const part = owner.parts.find((candidate) => candidate.id === id);
		if (part) return { id, label: part.label, kind: 'part', layer: part.layer };
		return { id, label: id, kind: 'unknown' };
	}

	async function openPart(partId: string): Promise<void> {
		activeTab = 'parts';
		layerFilter = 'all';
		await tick();
		document
			.getElementById('dc-part-' + partId)
			?.scrollIntoView({ behavior: 'smooth', block: 'center' });
	}
</script>

<Tabs.Root bind:value={activeTab} class="w-full">
	<Tabs.List class="w-full max-w-md" aria-label="Разделы разложения">
		<Tabs.Trigger value="live" class="flex-1">Live</Tabs.Trigger>
		<Tabs.Trigger value="parts" class="flex-1">
			Части
			<Badge variant="secondary">{manifest.parts.length}</Badge>
		</Tabs.Trigger>
		<Tabs.Trigger value="relations" class="flex-1">
			Связи
			<Badge variant="secondary">{manifest.links?.length ?? 0}</Badge>
		</Tabs.Trigger>
	</Tabs.List>

	<Tabs.Content value="live" class="mt-2 outline-none">
		<section class="flex flex-col gap-3" aria-labelledby="dc-live-heading">
			<div class="flex flex-wrap items-end justify-between gap-2">
				<div>
					<h2 id="dc-live-heading" class="text-base font-extrabold tracking-tight">
						Живой компонент
					</h2>
					<p class="text-xs text-muted-foreground">
						Реальные компоненты проекта; данные — локальный mock, интерактив работает.
					</p>
				</div>
				<span class="dc-pill">mock data</span>
			</div>
			<div class="dc-stage" data-dc-layer={manifest.layer}>
				<Live />
			</div>
		</section>

		{#if nestedChildren.length > 0}
			<section class="mt-7 flex flex-col gap-3" aria-labelledby="dc-nested-heading">
				<div>
					<h2 id="dc-nested-heading" class="text-base font-extrabold tracking-tight">
						Вложенные виджеты
						<span class="ml-1 text-xs font-medium text-muted-foreground">
							{nestedChildren.length}
						</span>
					</h2>
					<p class="text-xs text-muted-foreground">
						Дочерние манифесты этой сущности: переключите вкладку, чтобы увидеть живой компонент.
					</p>
				</div>
				<Tabs.Root bind:value={activeChild} class="w-full">
					<Tabs.List class="w-full flex-wrap" aria-label="Вложенные виджеты">
						{#each nestedChildren as child (manifestKey(child.kind, child.id))}
							{@const childKey = manifestKey(child.kind, child.id)}
							<Tabs.Trigger value={childKey} class="flex-1 gap-1.5">
								<span>{child.id}</span>
								<LayerBadge layer={child.layer} />
							</Tabs.Trigger>
						{/each}
					</Tabs.List>
					{#each nestedChildren as child (manifestKey(child.kind, child.id))}
						{@const childKey = manifestKey(child.kind, child.id)}
						{@const ChildLive = child.live}
						<Tabs.Content value={childKey} class="mt-2 outline-none">
							<div
								class="flex flex-wrap items-center justify-between gap-2 rounded-t-xl border border-b-0 border-border bg-card/60 px-3 py-2"
							>
								<p class="text-xs font-semibold">{child.title}</p>
								<a
									href={decomposeManifestHref(child)}
									class="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
								>
									Открыть манифест
									<ArrowRight class="size-3" aria-hidden="true" />
								</a>
							</div>
							<div class="dc-stage rounded-t-none" data-dc-layer={child.layer}>
								<ChildLive />
							</div>
						</Tabs.Content>
					{/each}
				</Tabs.Root>
			</section>
		{/if}
	</Tabs.Content>

	<Tabs.Content value="parts" class="mt-2 outline-none">
		<section class="flex flex-col gap-3" aria-labelledby="dc-parts-heading">
			<div class="flex flex-wrap items-end justify-between gap-2">
				<div>
					<h2 id="dc-parts-heading" class="text-base font-extrabold tracking-tight">
						Части
						<span class="ml-1 text-xs font-medium text-muted-foreground">
							{manifest.parts.length}
						</span>
					</h2>
					<p class="text-xs text-muted-foreground">
						Каждая карточка — самостоятельный компонент или зона; превью монтируются без store.
					</p>
				</div>
				<div
					class="flex flex-wrap items-center gap-1"
					role="group"
					aria-label="Фильтр частей по слою"
				>
					<button
						type="button"
						class="dc-filter"
						aria-pressed={layerFilter === 'all'}
						onclick={() => (layerFilter = 'all')}
					>
						Все
						<span>{manifest.parts.length}</span>
					</button>
					{#each layers as layer (layer)}
						<button
							type="button"
							class="dc-filter"
							aria-pressed={layerFilter === layer}
							onclick={() => (layerFilter = layer)}
						>
							<span class="size-1.5 rounded-full" style={`background: var(--dc-layer-${layer})`}
							></span>
							{layer}
						</button>
					{/each}
				</div>
			</div>

			<div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
				{#each filteredParts as part (part.id)}
					{@const Preview = part.preview}
					{@const parent = part.parent ? partById.get(part.parent) : undefined}
					<article
						id={'dc-part-' + part.id}
						class="dc-part flex scroll-mt-6 flex-col gap-2.5 rounded-2xl border border-border bg-card p-3"
						data-dc-layer={part.layer}
					>
						<header class="flex items-start justify-between gap-2">
							<div class="min-w-0">
								<LayerBadge layer={part.layer} />
								{#if part.parent}
									<p class="mt-1 text-[10px] text-muted-foreground">
										внутри
										<span class="font-semibold text-foreground">
											{parent?.label ?? part.parent}
										</span>
									</p>
								{/if}
							</div>
							<code
								class="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
							>
								#{part.id}
							</code>
						</header>
						<div class="dc-preview dc-part-preview">
							<Preview />
						</div>
						<div>
							<h3 class="text-sm leading-snug font-bold">{part.label}</h3>
							{#if part.caption}
								<p class="mt-1 text-[11px] leading-relaxed text-muted-foreground">
									{part.caption}
								</p>
							{/if}
						</div>
					</article>
				{/each}
			</div>
		</section>
	</Tabs.Content>

	<Tabs.Content value="relations" class="mt-2 outline-none">
		<div class="flex flex-col gap-6">
			<section class="grid gap-3 md:grid-cols-2">
				<div class="rounded-2xl border border-border bg-card p-4">
					<h2 class="flex items-center gap-1.5 text-sm font-extrabold">
						<ArrowLeft class="size-3.5" aria-hidden="true" /> Родитель
					</h2>
					{#if parentManifest}
						<div class="mt-2">
							<DecomposeNode
								node={{
									id: manifestKey(parentManifest.kind, parentManifest.id),
									label: parentManifest.title,
									kind: 'manifest',
									layer: parentManifest.layer,
									href: decomposeManifestHref(parentManifest)
								}}
							/>
						</div>
					{:else}
						<p class="mt-2 text-xs text-muted-foreground">Корневой манифест: родитель не задан.</p>
					{/if}
				</div>
				<div class="rounded-2xl border border-border bg-card p-4">
					<h2 class="flex items-center gap-1.5 text-sm font-extrabold">
						<ListTree class="size-3.5" aria-hidden="true" /> Дочерние манифесты
						<span class="text-xs font-medium text-muted-foreground">
							{nestedChildren.length}
						</span>
					</h2>
					{#if nestedChildren.length === 0}
						<p class="mt-2 text-xs text-muted-foreground">
							Дочерних манифестов нет — только части.
						</p>
					{:else}
						<ul class="mt-2 flex flex-col gap-1.5">
							{#each nestedChildren as child (manifestKey(child.kind, child.id))}
								<li>
									<DecomposeNode
										node={{
											id: manifestKey(child.kind, child.id),
											label: child.title,
											kind: 'manifest',
											layer: child.layer,
											href: decomposeManifestHref(child)
										}}
									/>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			</section>

			<section class="flex flex-col gap-2">
				<h2 class="flex items-center gap-1.5 text-sm font-extrabold">
					<Link2 class="size-3.5" aria-hidden="true" /> Связи частей
					<span class="text-xs font-medium text-muted-foreground">
						{manifest.links?.length ?? 0}
					</span>
				</h2>
				<p class="text-xs text-muted-foreground">
					Пары из <code>links</code>: id частей и ключи манифестов (<code>kind:id</code>). Клик по
					части открывает её карточку на вкладке «Части».
				</p>
				{#if manifest.links && manifest.links.length > 0}
					<ul class="flex flex-col gap-1.5">
						{#each manifest.links as [from, to] (from + '→' + to)}
							<li class="flex flex-wrap items-center gap-1.5">
								<DecomposeNode node={resolveNode(manifest, from)} onpart={openPart} />
								<ArrowRight class="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
								<DecomposeNode node={resolveNode(manifest, to)} onpart={openPart} />
							</li>
						{/each}
					</ul>
				{:else}
					<p class="text-xs text-muted-foreground italic">Явных связей нет.</p>
				{/if}
			</section>

			{#if incoming.length > 0}
				<section class="flex flex-col gap-2">
					<h2 class="flex items-center gap-1.5 text-sm font-extrabold">
						<Info class="size-3.5" aria-hidden="true" /> Входящие ссылки из других манифестов
					</h2>
					<ul class="flex flex-col gap-1.5">
						{#each incoming as entry (manifestKey(entry.manifest.kind, entry.manifest.id))}
							{#each entry.links as [from, to] (manifestKey(entry.manifest.kind, entry.manifest.id) + ':' + from + '→' + to)}
								<li class="flex flex-wrap items-center gap-1.5">
									<a
										href={decomposeManifestHref(entry.manifest)}
										class="text-[11px] font-semibold text-primary hover:underline"
									>
										{entry.manifest.kind}/{entry.manifest.id}
									</a>
									<span aria-hidden="true" class="text-muted-foreground">·</span>
									<DecomposeNode node={resolveNode(entry.manifest, from)} />
									<ArrowRight class="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
									<DecomposeNode node={resolveNode(entry.manifest, to)} />
								</li>
							{/each}
						{/each}
					</ul>
				</section>
			{/if}
		</div>
	</Tabs.Content>
</Tabs.Root>
