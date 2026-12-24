<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Badge } from '$lib/shared/ui/badge';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { Activity } from '@lucide/svelte';
	import type { AnalyticsRecentSession } from './analytics-view';

	let { recentSessions }: { recentSessions: readonly AnalyticsRecentSession[] } = $props();
</script>

<Card class="border-border/50">
	<CardHeader>
		<CardTitle class="flex items-center gap-2 text-base">
			<Activity class="h-4 w-4 text-success-500" />
			{adminStrings.analyticsRecentSessionsTitle}
		</CardTitle>
		<CardDescription>{adminStrings.analyticsRecentSessionsDesc}</CardDescription>
	</CardHeader>
	<CardContent>
		{#if recentSessions.length === 0}
			<p class="py-6 text-center text-xs text-muted-foreground">
				{adminStrings.analyticsNoSessionsYet}
			</p>
		{:else}
			<div class="overflow-x-auto">
				<table class="w-full text-left text-xs">
					<thead class="border-b border-border/40 text-muted-foreground">
						<tr>
							<th class="pb-2 font-medium">{adminStrings.analyticsChapterBookCol}</th>
							<th class="pb-2 font-medium">{adminStrings.analyticsListenerCol}</th>
							<th class="pb-2 font-medium">{adminStrings.analyticsListeningTimeCol}</th>
							<th class="pb-2 font-medium">{adminStrings.analyticsDateTimeCol}</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-border/20">
						{#each recentSessions as session (session.id)}
							<tr>
								<td class="py-2.5 font-medium">
									<div>{session.chapterTitle}</div>
									<div class="text-[11px] text-muted-foreground">
										{session.bookTitle} •
										{session.versionId === 'default'
											? adminStrings.analyticsVersionNew
											: adminStrings.analyticsVersionOld}
									</div>
								</td>
								<td class="py-2.5 text-muted-foreground">{session.user}</td>
								<td class="py-2.5">
									<Badge variant="outline" class="font-mono text-[11px]">
										{session.formattedDuration}
									</Badge>
								</td>
								<td class="py-2.5 text-muted-foreground">
									{new Date(session.startedAt).toLocaleString('ru-RU')}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</CardContent>
</Card>
