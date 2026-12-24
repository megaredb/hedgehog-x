<script lang="ts">
	import type { AdminMomentsPageData } from '$lib/server/admin-moments-page';
	import { adminTitle } from '$lib/shared/constants';
	import { adminStrings } from '$lib/shared/constants';
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { SvelteMap } from 'svelte/reactivity';
	import { Badge } from '$lib/shared/ui/badge';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import TimecodeInput from '$lib/shared/ui/TimecodeInput.svelte';
	import { formatDuration, formatRelativeTime } from '$lib/shared/lib/utils';
	import { Check, Clock, Play, ShieldBan, ShieldCheck, X } from '@lucide/svelte';

	let { data }: { data: AdminMomentsPageData & { isFullAdmin: boolean } } = $props();

	let activeAudioId = $state<string | null>(null);
	let audioElements = new SvelteMap<string, HTMLAudioElement>();
	let editedSeconds = new SvelteMap<string, number>();

	function getEditedSeconds(sub: { id: string; timestampSeconds: number }): number {
		return editedSeconds.get(sub.id) ?? Math.round(sub.timestampSeconds);
	}

	function setEditedSeconds(subId: string, seconds: number) {
		editedSeconds.set(subId, Math.max(0, Math.round(seconds)));
	}

	function capturePreviewTime(subId: string) {
		const el = audioElements.get(subId);
		if (!el || !Number.isFinite(el.currentTime)) return;
		editedSeconds.set(subId, Math.max(0, Math.floor(el.currentTime)));
	}

	function registerAudio(node: HTMLAudioElement, key: string) {
		audioElements.set(key, node);
		return {
			destroy() {
				audioElements.delete(key);
			}
		};
	}

	function playPreviewAround(subId: string, timestampSeconds: number) {
		const el = audioElements.get(subId);
		if (!el) return;
		for (const [key, other] of audioElements.entries()) {
			if (key !== subId && !other.paused) other.pause();
		}
		el.currentTime = Math.max(0, timestampSeconds - 5);
		activeAudioId = subId;
		void el.play().catch(() => {});
	}

	function switchStatus(status: 'pending' | 'approved' | 'rejected') {
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(`${resolve('/admin/moments')}?status=${status}`);
	}
</script>

<svelte:head>
	<title>{adminTitle(adminStrings.momentsTitle)}</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex flex-wrap items-start justify-between gap-3">
		<div>
			<h1 class="text-2xl font-bold tracking-tight">{adminStrings.momentsTitle}</h1>
			<p class="text-sm text-muted-foreground">
				Проверка предложений таймкодов и привязок иллюстраций от пользователей перед публикацией.
			</p>
		</div>
		<div class="flex items-center gap-1.5 rounded-lg bg-muted p-1">
			<Button
				type="button"
				size="sm"
				variant={data.status === 'pending' ? 'default' : 'ghost'}
				class="h-8 gap-1.5 text-xs"
				onclick={() => switchStatus('pending')}
			>
				На проверке
				{#if data.pendingCount > 0}
					<Badge variant="secondary" class="h-4 px-1.5 text-[10px]">{data.pendingCount}</Badge>
				{/if}
			</Button>
			<Button
				type="button"
				size="sm"
				variant={data.status === 'approved' ? 'default' : 'ghost'}
				class="h-8 text-xs"
				onclick={() => switchStatus('approved')}
			>
				Одобренные
			</Button>
			<Button
				type="button"
				size="sm"
				variant={data.status === 'rejected' ? 'default' : 'ghost'}
				class="h-8 text-xs"
				onclick={() => switchStatus('rejected')}
			>
				Отклонённые
			</Button>
		</div>
	</div>

	{#if data.submissions.length === 0}
		<Card>
			<CardContent class="flex flex-col items-center gap-2 py-14 text-center">
				<Clock class="h-8 w-8 text-muted-foreground/60" />
				<p class="text-sm font-medium">Предложений в этом разделе нет</p>
				<p class="text-xs text-muted-foreground">
					Включите приём таймкодов в разделе «Сайт → Настройки», чтобы участники могли отправлять
					предложения.
				</p>
			</CardContent>
		</Card>
	{:else}
		<div class="space-y-4">
			{#each data.submissions as sub (sub.id)}
				<Card class="border-border/60">
					<CardHeader class="pb-3">
						<div class="flex flex-wrap items-start justify-between gap-2">
							<div class="space-y-1">
								<div class="flex flex-wrap items-center gap-2">
									<CardTitle class="text-base">{sub.bookTitle} · {sub.volumeTitle}</CardTitle>
									<Badge variant="outline" class="font-mono text-[11px]">
										Глава {sub.chapterNumber}: {sub.chapterTitle}
									</Badge>
									{#if sub.versionId !== 'default'}
										<Badge variant="secondary" class="text-[10px]">{sub.versionId}</Badge>
									{/if}
								</div>
								<CardDescription class="flex flex-wrap items-center gap-2 text-xs">
									<span>От: <strong>{sub.userName}</strong></span>
									{#if sub.userTimecodeAccess === 'whitelist'}
										<Badge class="bg-success-500/15 text-success-600 dark:text-success-400">
											Белый список
										</Badge>
									{:else if sub.userTimecodeAccess === 'blacklist'}
										<Badge variant="destructive">Чёрный список</Badge>
									{/if}
									<span>· {formatRelativeTime(new Date(sub.createdAt))}</span>
								</CardDescription>
							</div>

							{#if data.isFullAdmin}
								<div class="flex flex-wrap items-center gap-1.5">
									<form method="POST" action="?/setTimecodeAccess" use:enhance>
										<input type="hidden" name="userId" value={sub.userId} />
										<input
											type="hidden"
											name="timecodeAccess"
											value={sub.userTimecodeAccess === 'whitelist' ? 'default' : 'whitelist'}
										/>
										<Button
											type="submit"
											size="sm"
											variant={sub.userTimecodeAccess === 'whitelist' ? 'secondary' : 'outline'}
											class="h-7 gap-1 text-[11px]"
										>
											<ShieldCheck class="h-3.5 w-3.5" />
											{sub.userTimecodeAccess === 'whitelist' ? 'Убрать из WL' : 'В белый список'}
										</Button>
									</form>
									<form method="POST" action="?/setTimecodeAccess" use:enhance>
										<input type="hidden" name="userId" value={sub.userId} />
										<input
											type="hidden"
											name="timecodeAccess"
											value={sub.userTimecodeAccess === 'blacklist' ? 'default' : 'blacklist'}
										/>
										<Button
											type="submit"
											size="sm"
											variant={sub.userTimecodeAccess === 'blacklist' ? 'destructive' : 'outline'}
											class="h-7 gap-1 text-[11px]"
										>
											<ShieldBan class="h-3.5 w-3.5" />
											{sub.userTimecodeAccess === 'blacklist'
												? 'Разблокировать'
												: 'В чёрный список'}
										</Button>
									</form>
								</div>
							{/if}
						</div>
					</CardHeader>

					<CardContent class="space-y-4">
						<div class="flex flex-col gap-4 md:flex-row">
							{#if sub.illustrationUrl}
								<div
									class="h-32 w-24 shrink-0 overflow-hidden rounded-lg border border-border/50 bg-muted"
								>
									<BlurhashImage
										src={sub.illustrationUrl}
										alt={sub.illustrationCaption || sub.title}
										class="h-full w-full"
										loading="lazy"
									/>
								</div>
							{/if}

							<div class="min-w-0 flex-1 space-y-3">
								<!-- Audio preview around suggested timestamp -->
								<div class="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/20 p-2.5">
									<Button
										type="button"
										size="sm"
										variant="secondary"
										class="h-8 gap-1.5 text-xs"
										onclick={() => playPreviewAround(sub.id, getEditedSeconds(sub))}
									>
										<Play class="h-3.5 w-3.5" />
										С {formatDuration(Math.max(0, getEditedSeconds(sub) - 5))}
									</Button>
									<audio
										use:registerAudio={sub.id}
										src={sub.chapterAudioUrl}
										controls
										preload="none"
										class="h-8 min-w-[200px] flex-1"
									></audio>
									{#if activeAudioId === sub.id}
										<Badge variant="outline" class="text-[10px]">Предпросмотр</Badge>
									{/if}
								</div>

								{#if sub.note}
									<p class="rounded-md bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
										Комментарий автора: {sub.note}
									</p>
								{/if}

								{#if sub.status === 'pending'}
									<form
										method="POST"
										action="?/approve"
										use:enhance
										class="grid gap-3 rounded-lg border border-border/50 bg-card/50 p-3 sm:grid-cols-[1fr_210px_auto]"
									>
										<input type="hidden" name="id" value={sub.id} />
										<input type="hidden" name="timestampSeconds" value={getEditedSeconds(sub)} />
										<div class="space-y-1">
											<Label for={`title-${sub.id}`} class="text-xs"
												>Название (можно уточнить)</Label
											>
											<Input
												id={`title-${sub.id}`}
												name="title"
												value={sub.title}
												maxlength={255}
												required
											/>
										</div>
										<div class="space-y-1">
											<div class="flex items-center justify-between gap-2">
												<Label for={`time-${sub.id}`} class="text-xs">Таймкод</Label>
												<button
													type="button"
													class="text-[11px] font-medium text-primary hover:underline"
													onclick={() => capturePreviewTime(sub.id)}
												>
													Из плеера
												</button>
											</div>
											<TimecodeInput
												id={`time-${sub.id}`}
												value={getEditedSeconds(sub)}
												max={Math.max(1, Math.ceil(sub.chapterDuration || 86_400))}
												step={1}
												onchange={(sec) => setEditedSeconds(sub.id, sec)}
											/>
										</div>
										<div class="flex items-end gap-2">
											<Button type="submit" size="sm" class="gap-1.5">
												<Check class="h-3.5 w-3.5" />
												Одобрить
											</Button>
										</div>
									</form>

									<form method="POST" action="?/reject" use:enhance class="flex flex-wrap gap-2">
										<input type="hidden" name="id" value={sub.id} />
										<Input
											name="reviewComment"
											placeholder="Причина отклонения (необязательно)"
											maxlength={300}
											class="h-8 max-w-sm text-xs"
										/>
										<Button type="submit" size="sm" variant="outline" class="h-8 gap-1 text-xs">
											<X class="h-3.5 w-3.5" />
											Отклонить
										</Button>
									</form>
								{:else}
									<div class="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
										<span
											>Таймкод: <strong class="font-mono text-foreground"
												>{formatDuration(sub.timestampSeconds)}</strong
											></span
										>
										<span>Название: <strong class="text-foreground">{sub.title}</strong></span>
										{#if sub.reviewComment}
											<span>Комментарий: {sub.reviewComment}</span>
										{/if}
									</div>
								{/if}
							</div>
						</div>
					</CardContent>
				</Card>
			{/each}
		</div>
	{/if}
</div>
