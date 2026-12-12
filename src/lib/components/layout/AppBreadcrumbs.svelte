<script lang="ts">
	import * as Breadcrumb from '$lib/components/ui/breadcrumb/index.js';
	import { page } from '$app/state';
	import { db } from '$lib/client/db';
	import { useDexie } from '$lib/client/db/useLiveQuery.svelte';
	import { strings } from '$lib/constants/strings';

	let segments = $derived(page.url.pathname.split('/').filter(Boolean));
	type BreadcrumbPageData = {
		book?: { title?: string | null } | null;
		volume?: { title?: string | null } | null;
	};
	const pageData = $derived(page.data as BreadcrumbPageData);
	const pageBookTitle = $derived(pageData.book?.title ?? '');
	const pageVolumeTitle = $derived(pageData.volume?.title ?? '');

	let bookId = $derived(segments[0] === 'books' && segments[1] ? segments[1] : null);
	let volumeId = $derived(segments[0] === 'books' && segments[2] ? segments[2] : null);

	const bookQuery = useDexie(
		async () => {
			if (!bookId) return undefined;
			return db.books.get(bookId);
		},
		() => undefined,
		() => [bookId]
	);

	const volumeQuery = useDexie(
		async () => {
			if (!volumeId) return undefined;
			return db.volumes.get(volumeId);
		},
		() => undefined,
		() => [volumeId]
	);

	const breadcrumbTranslations: Record<string, string> = strings.breadcrumbs;

	let breadcrumbs = $derived(
		segments.map((segment, i) => {
			let title: string;
			if (segment === bookId) {
				title = bookQuery.data?.title || pageBookTitle || strings.common.loading;
			} else if (segment === volumeId) {
				title = volumeQuery.data?.title || pageVolumeTitle || strings.common.loading;
			} else if (segments[0] === 'bookmarks' && i === 1) {
				// Public shared bookmark: never show the raw link id.
				title = strings.breadcrumbs.sharedBookmark;
			} else if (breadcrumbTranslations[segment]) {
				title = breadcrumbTranslations[segment];
			} else if (segment.length > 32 || /^[0-9a-f-]{16,}$/i.test(segment)) {
				// Never expose a raw database ID as a breadcrumb label.
				title = strings.breadcrumbs.unknown;
			} else {
				title = segment.replace(/[-_]+/g, ' ');
				title = title.charAt(0).toUpperCase() + title.slice(1);
			}

			return {
				segment,
				title,
				href: '/' + segments.slice(0, i + 1).join('/'),
				isLast: i === segments.length - 1
			};
		})
	);
</script>

{#if segments.length > 0}
	<div
		class="top-0 z-10 w-full overflow-hidden border-b bg-background/80 px-4 py-3 backdrop-blur-md"
	>
		<!-- Horizontal scroll container (hide scrollbar) -->
		<div class="no-scrollbar flex min-h-[32px] w-full items-center overflow-x-auto">
			<Breadcrumb.Root class="min-w-0 flex-1">
				<Breadcrumb.List class="min-w-0 flex-nowrap whitespace-nowrap">
					<Breadcrumb.Item class="shrink-0">
						<Breadcrumb.Link href="/">{strings.breadcrumbs.home}</Breadcrumb.Link>
					</Breadcrumb.Item>

					{#each breadcrumbs as bc, i (bc.segment)}
						{#if breadcrumbs.length <= 3 || i === 0 || i >= breadcrumbs.length - 2}
							<Breadcrumb.Separator class="shrink-0" />
							<Breadcrumb.Item class={bc.isLast ? 'flex min-w-0 flex-1' : 'min-w-0 shrink-0'}>
								{#if bc.isLast}
									<Breadcrumb.Page class="block min-w-0 truncate" title={bc.title}>
										{bc.title}
									</Breadcrumb.Page>
								{:else}
									<Breadcrumb.Link
										href={bc.href}
										class="block max-w-[85px] truncate sm:max-w-[200px] md:max-w-none"
										title={bc.title}
									>
										{bc.title}
									</Breadcrumb.Link>
								{/if}
							</Breadcrumb.Item>
						{:else if i === 1}
							<Breadcrumb.Separator class="shrink-0" />
							<Breadcrumb.Item class="shrink-0">
								<Breadcrumb.Ellipsis />
							</Breadcrumb.Item>
						{/if}
					{/each}
				</Breadcrumb.List>
			</Breadcrumb.Root>
		</div>
	</div>
{/if}

<style>
	/* Hide scrollbar for Chrome, Safari and Opera */
	.no-scrollbar::-webkit-scrollbar {
		display: none;
	}

	/* Hide scrollbar for IE, Edge and Firefox */
	.no-scrollbar {
		-ms-overflow-style: none; /* IE and Edge */
		scrollbar-width: none; /* Firefox */
	}
</style>
