<script lang="ts">
	import * as Breadcrumb from '$lib/shared/ui/breadcrumb/index.js';
	import { cn } from '$lib/shared/lib/cn';
	import { APP_CHROME_SURFACE_CLASS } from '$lib/shared/lib/scroll-visibility';
	import { strings } from '$lib/shared/constants';
	import { buildBreadcrumbTrail, type BreadcrumbCrumb } from './breadcrumb-model';

	let {
		crumbs,
		hidden = false,
		elevated = false,
		topOffset = 0,
		element = $bindable<HTMLElement | null>(null)
	}: {
		crumbs: BreadcrumbCrumb[];
		hidden?: boolean;
		elevated?: boolean;
		topOffset?: number;
		element?: HTMLElement | null;
	} = $props();

	const trail = $derived(buildBreadcrumbTrail(crumbs));
</script>

<div
	bind:this={element}
	data-slot="breadcrumb-trail"
	data-elevated={elevated}
	data-hidden={hidden}
	class={cn(
		'sticky top-0 z-10 w-full overflow-hidden px-4 py-1.5',
		APP_CHROME_SURFACE_CLASS,
		elevated ? 'border-b border-border/40 shadow-sm' : 'border-b border-transparent'
	)}
	style:top={`${topOffset}px`}
	style:translate={hidden ? `0 calc(-100% - ${topOffset}px)` : '0 0'}
>
	<!-- Horizontal scroll container (hide scrollbar) -->
	<div
		class="flex min-h-11 w-full [scrollbar-width:none] items-center overflow-x-auto [-ms-overflow-style:none] sm:min-h-7 [&::-webkit-scrollbar]:hidden"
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
