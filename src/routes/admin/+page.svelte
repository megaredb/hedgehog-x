<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { adminTitle } from '$lib/constants/brand';
	import {
		Card,
		CardHeader,
		CardTitle,
		CardDescription,
		CardContent
	} from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import OnlineCard from '$lib/components/admin/OnlineCard.svelte';
	import { strings } from '$lib/constants/strings';
	import adminStrings from '$lib/constants/strings-admin';
	import {
		BookOpen,
		Layers,
		Disc3,
		Image as ImageIcon,
		Users,
		Crown,
		Heart,
		Plus,
		ArrowRight
	} from '@lucide/svelte';

	let { data } = $props();

	const stats = $derived([
		{
			label: adminStrings.statBooks,
			count: data.counts.books,
			subtext: adminStrings.statBooksSub,
			icon: BookOpen,
			href: '/admin/content',
			color: 'text-blue-500'
		},
		{
			label: adminStrings.statVolumes,
			count: data.counts.volumes,
			subtext: adminStrings.statVolumesSub,
			icon: Layers,
			href: '/admin/content?tab=volume',
			color: 'text-amber-500'
		},
		{
			label: adminStrings.statChapters,
			count: data.counts.chapters,
			subtext: adminStrings.statChaptersSub,
			icon: Disc3,
			href: '/admin/content?tab=chapters',
			color: 'text-purple-500'
		},
		{
			label: adminStrings.statIllustrations,
			count: data.counts.illustrations,
			subtext: adminStrings.statIllustrationsSub,
			icon: ImageIcon,
			href: '/admin/media',
			color: 'text-emerald-500'
		},
		{
			label: adminStrings.statLikes,
			count: data.counts.likes,
			subtext: adminStrings.statLikesSub,
			icon: Heart,
			href: '/admin/analytics',
			color: 'text-rose-500'
		},
		{
			label: adminStrings.statListeners,
			count: data.counts.users,
			subtext: adminStrings.statListenersSub,
			icon: Users,
			href: '/admin/users',
			color: 'text-rose-500'
		},
		{
			label: adminStrings.statSubscribers,
			count: data.counts.subscribers,
			subtext: adminStrings.statSubscribersSub,
			icon: Crown,
			href: '/admin/users',
			color: 'text-emerald-500'
		}
	]);
</script>

<svelte:head><title>{adminTitle(adminStrings.navOverview)}</title></svelte:head>

<div class="space-y-8">
	<div>
		<h1 class="type-page-title">{adminStrings.overviewHeading}</h1>
		<p class="mt-1 text-sm text-muted-foreground">
			{adminStrings.overviewSubtitle}
		</p>
	</div>

	<OnlineCard initial={data.online} />

	<!-- Stats Grid -->
	<div class="flex flex-wrap gap-3">
		{#each stats as stat (stat.label)}
			{@const Icon = stat.icon}
			<Button
				href={stat.href}
				variant="ghost"
				class="block h-auto min-w-0 grow basis-36 p-0 text-left hover:bg-transparent sm:basis-56"
			>
				<Card class="h-full border-border/50 transition hover:border-primary/40">
					<CardContent class="p-3">
						<div class="flex items-center justify-between gap-2">
							<p class="truncate text-xs font-medium text-muted-foreground">{stat.label}</p>
							<div class="shrink-0 rounded-lg bg-muted/60 p-1.5 {stat.color}">
								<Icon class="h-3.5 w-3.5" />
							</div>
						</div>
						<p class="mt-1.5 text-xl font-bold tracking-tight">{stat.count}</p>
						<p class="mt-0.5 truncate text-xs text-muted-foreground">{stat.subtext}</p>
					</CardContent>
				</Card>
			</Button>
		{/each}
	</div>

	<!-- Quick Actions -->
	<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
		<Card class="border-border/50 bg-card/60">
			<CardHeader class="pb-3">
				<CardTitle class="flex items-center gap-2 text-base">
					<BookOpen class="h-4 w-4 text-blue-500" />
					{adminStrings.addBookTitle}
				</CardTitle>
				<CardDescription class="text-xs">{adminStrings.addBookDesc}</CardDescription>
			</CardHeader>
			<CardContent>
				<Button href="/admin/content?new=book" size="sm" class="w-full gap-1.5">
					<Plus class="h-4 w-4" />
					{adminStrings.createBookBtn}
				</Button>
			</CardContent>
		</Card>

		<Card class="border-border/50 bg-card/60">
			<CardHeader class="pb-3">
				<CardTitle class="flex items-center gap-2 text-base">
					<Layers class="h-4 w-4 text-amber-500" />
					{adminStrings.addVolumeTitle}
				</CardTitle>
				<CardDescription class="text-xs">{adminStrings.addVolumeDesc}</CardDescription>
			</CardHeader>
			<CardContent>
				<Button href="/admin/content?new=volume" size="sm" class="w-full gap-1.5">
					<Plus class="h-4 w-4" />
					{adminStrings.createVolumeBtn}
				</Button>
			</CardContent>
		</Card>

		<Card class="border-border/50 bg-card/60">
			<CardHeader class="pb-3">
				<CardTitle class="flex items-center gap-2 text-base">
					<Disc3 class="h-4 w-4 text-purple-500" />
					{adminStrings.uploadChapterTitle}
				</CardTitle>
				<CardDescription class="text-xs">{adminStrings.uploadChapterDesc}</CardDescription>
			</CardHeader>
			<CardContent>
				<Button href="/admin/content?new=chapter" size="sm" class="w-full gap-1.5">
					<Plus class="h-4 w-4" />
					{adminStrings.uploadChapterTitle}
				</Button>
			</CardContent>
		</Card>

		<Card class="border-border/50 bg-card/60">
			<CardHeader class="pb-3">
				<CardTitle class="flex items-center gap-2 text-base">
					<ImageIcon class="h-4 w-4 text-emerald-500" />
					{adminStrings.illustrationTitle}
				</CardTitle>
				<CardDescription class="text-xs">{adminStrings.illustrationDesc}</CardDescription>
			</CardHeader>
			<CardContent>
				<Button href="/admin/content?new=illustration" size="sm" class="w-full gap-1.5">
					<Plus class="h-4 w-4" />
					{adminStrings.uploadArtBtn}
				</Button>
			</CardContent>
		</Card>
	</div>

	<!-- Recent Books -->
	<Card class="border-border/50">
		<CardHeader class="flex flex-row items-center justify-between pb-3">
			<div>
				<CardTitle class="text-lg">{adminStrings.recentBooksTitle}</CardTitle>
				<CardDescription class="text-xs">{adminStrings.recentBooksDesc}</CardDescription>
			</div>
			<Button href="/admin/content" variant="ghost" size="sm" class="gap-1 text-xs">
				{strings.common.allBooks}
				<ArrowRight class="h-3.5 w-3.5" />
			</Button>
		</CardHeader>
		<CardContent>
			{#if data.recentBooks.length === 0}
				<div class="py-8 text-center text-sm text-muted-foreground">
					{adminStrings.recentBooksEmpty}
				</div>
			{:else}
				<div class="divide-y divide-border/40">
					{#each data.recentBooks as book (book.id)}
						<div class="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
							<div class="flex w-full min-w-0 items-center gap-3 sm:w-auto">
								{#if book.coverUrl}
									<img
										src={book.coverUrl}
										alt={book.title}
										class="h-12 w-9 shrink-0 rounded border border-border/40 object-cover shadow-xs"
									/>
								{:else}
									<div class="flex h-12 w-9 shrink-0 items-center justify-center rounded bg-muted">
										<BookOpen class="h-4 w-4 text-muted-foreground" />
									</div>
								{/if}
								<div class="min-w-0">
									<p class="line-clamp-2 text-sm leading-snug font-medium">{book.title}</p>
									<p class="truncate text-xs text-muted-foreground">
										{book.description || adminStrings.noDescription}
									</p>
								</div>
							</div>
							<div
								class="flex flex-wrap items-center gap-2 self-start pl-12 sm:shrink-0 sm:self-auto sm:pl-0"
							>
								<Button href={'/admin/content?edit=' + book.id} variant="outline" size="sm">
									{strings.common.edit}
								</Button>
								<Button href="/books/{book.id}" variant="ghost" size="sm"
									>{adminStrings.previewBtn}</Button
								>
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</CardContent>
	</Card>
</div>
