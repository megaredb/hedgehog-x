<script lang="ts">
	import { Crown, Trophy } from '@lucide/svelte';
	import { Badge } from '$lib/shared/ui/badge';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { Progress } from '$lib/shared/ui/progress';
	import { Skeleton } from '$lib/shared/ui/skeleton';
	import { UserAvatar } from '$lib/shared/ui/common';
	import { adminStrings } from '$lib/shared/constants';
	import { pluralRu } from '$lib/shared/lib/plural';
	import { formatStatNumber } from '$lib/shared/lib/utils';

	/** Рейтинг слушателей: Card/Badge/UserAvatar/Progress в стиле AdminAnalyticsPage. */
	type RatingState = 'loading' | 'data';

	let { state = 'data' }: { state?: RatingState } = $props();

	const LISTENERS = [
		{ name: 'Анна Ковалёва', hours: 28.6, sessions: 41, chapters: 12, premium: true },
		{ name: 'Михаил Орлов', hours: 24.2, sessions: 35, chapters: 10, premium: false },
		{ name: 'Дарья Соколова', hours: 19.8, sessions: 28, chapters: 9, premium: false },
		{ name: 'Иван Петров', hours: 15.4, sessions: 22, chapters: 7, premium: false },
		{ name: 'Елена Новикова', hours: 11.2, sessions: 16, chapters: 5, premium: false }
	];
	const maxHours = Math.max(...LISTENERS.map((listener) => listener.hours));
</script>

<div class="rating-case" data-rating-state={state} inert>
	<Card class="border-border/50" aria-busy={state === 'loading'}>
		<CardHeader>
			{#if state === 'loading'}
				<Skeleton class="h-5 w-44" />
				<Skeleton class="mt-1 h-4 w-64 max-w-full" />
			{:else}
				<CardTitle class="flex items-center gap-2 text-base">
					<Trophy class="h-4 w-4 text-warning-500" aria-hidden="true" />
					Топ слушателей
				</CardTitle>
				<CardDescription>Лидеры по времени прослушивания за последние 30 дней.</CardDescription>
			{/if}
		</CardHeader>
		<CardContent>
			<div class="space-y-3">
				{#if state === 'loading'}
					{#each [0, 1, 2, 3, 4] as idx (idx)}
						<div class="rounded-lg border border-border/40 bg-card/40 p-3">
							<div class="flex items-center justify-between gap-3">
								<div class="flex min-w-0 items-center gap-3">
									<Skeleton class="h-6 w-6 shrink-0 rounded-md" />
									<Skeleton class="h-8 w-8 shrink-0 rounded-full" />
									<div class="min-w-0 flex-1 space-y-1.5">
										<Skeleton class="h-3.5 w-36" />
										<Skeleton class="h-3 w-28" />
									</div>
								</div>
								<Skeleton class="h-5 w-16 shrink-0 rounded-4xl" />
							</div>
							<Skeleton class="mt-2 h-1.5 w-full rounded-full" />
						</div>
					{/each}
				{:else}
					{#each LISTENERS as listener, index (listener.name)}
						<div class="rounded-lg border border-border/40 bg-card/40 p-3">
							<div class="flex items-center justify-between gap-3">
								<div class="flex min-w-0 items-center gap-3">
									<span
										class="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold {index ===
										0
											? 'bg-warning-500/15 text-warning-700 dark:text-warning-300'
											: 'bg-muted text-muted-foreground'}"
									>
										{index + 1}
									</span>
									<UserAvatar
										name={listener.name}
										premium={listener.premium}
										size={32}
										decorative
									/>
									<div class="min-w-0">
										<p class="flex items-center gap-1.5 truncate text-sm font-medium">
											<span class="truncate">{listener.name}</span>
											{#if listener.premium}
												<Crown class="h-3.5 w-3.5 shrink-0 text-warning-500" aria-hidden="true" />
											{/if}
										</p>
										<p class="mt-0.5 text-xs text-muted-foreground">
											{listener.sessions}
											{pluralRu(listener.sessions, ...adminStrings.analyticsSessionForms)} · {listener.chapters}
											глав
										</p>
									</div>
								</div>
								<Badge variant="secondary" class="shrink-0 font-mono text-xs">
									{formatStatNumber(listener.hours)} ч
								</Badge>
							</div>
							<Progress
								class="mt-2 h-1.5"
								value={Math.round((listener.hours / maxHours) * 100)}
								max={100}
								aria-label={`Время прослушивания: ${formatStatNumber(listener.hours)} ч`}
							/>
						</div>
					{/each}
				{/if}
			</div>
		</CardContent>
	</Card>
</div>

<style>
	.rating-case {
		width: 100%;
	}
</style>
