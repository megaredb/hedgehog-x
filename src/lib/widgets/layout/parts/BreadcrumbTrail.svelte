<script lang="ts">
	import * as Breadcrumb from '$lib/shared/ui/breadcrumb/index.js';
	import { strings } from '$lib/shared/constants';
	import { buildBreadcrumbTrail, type BreadcrumbCrumb } from './breadcrumb-model';

	let { crumbs }: { crumbs: BreadcrumbCrumb[] } = $props();

	const trail = $derived(buildBreadcrumbTrail(crumbs));
</script>

<div class="top-0 z-10 w-full overflow-hidden border-b bg-background/80 px-4 py-3 backdrop-blur-md">
	<!-- Horizontal scroll container (hide scrollbar) -->
	<div
		class="flex min-h-[32px] w-full [scrollbar-width:none] items-center overflow-x-auto [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
	>
		<Breadcrumb.Root class="min-w-0 flex-1">
			<Breadcrumb.List class="min-w-0 flex-nowrap whitespace-nowrap">
				<Breadcrumb.Item class="shrink-0">
					<Breadcrumb.Link href="/">{strings.breadcrumbs.home}</Breadcrumb.Link>
				</Breadcrumb.Item>

				{#each trail as item, i (item.kind === 'crumb' ? item.crumb.segment : `ellipsis-${i}`)}
					<Breadcrumb.Separator class="shrink-0" />
					{#if item.kind === 'ellipsis'}
						<Breadcrumb.Item class="shrink-0">
							<Breadcrumb.Ellipsis />
						</Breadcrumb.Item>
					{:else if item.crumb.isLast}
						<Breadcrumb.Item class="flex min-w-0 flex-1">
							<Breadcrumb.Page class="block min-w-0 truncate" title={item.crumb.title}>
								{item.crumb.title}
							</Breadcrumb.Page>
						</Breadcrumb.Item>
					{:else}
						<Breadcrumb.Item class="min-w-0 shrink-0">
							<Breadcrumb.Link
								href={item.crumb.href}
								class="block max-w-[85px] truncate sm:max-w-[200px] md:max-w-none"
								title={item.crumb.title}
							>
								{item.crumb.title}
							</Breadcrumb.Link>
						</Breadcrumb.Item>
					{/if}
				{/each}
			</Breadcrumb.List>
		</Breadcrumb.Root>
	</div>
</div>
