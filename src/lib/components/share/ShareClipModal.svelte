<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { onDestroy } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import BaseModal from '$lib/components/overlay/BaseModal.svelte';
	import TimecodeInput from '$lib/components/audio/TimecodeInput.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Badge } from '$lib/components/ui/badge';
	import {
		CLIP_MAX_NOTE_LENGTH,
		CLIP_MAX_SECONDS,
		CLIP_MIN_SECONDS,
		buildClipShareText,
		validateClipRange
	} from '$lib/clips/domain';
	import { formatDuration } from '$lib/utils/time';
	import { getMediaUrlCandidates } from '$lib/utils/mirror';
	import { trackEvent } from '$lib/client/analytics';
	import {
		Check,
		Copy,
		Crown,
		ExternalLink,
		Loader2,
		Pause,
		Play,
		Scissors,
		TriangleAlert
	} from '@lucide/svelte';

	interface ClipTarget {
		chapterId: string;
		versionId?: string;
		chapterTitle: string;
		audioUrl?: string;
		durationSeconds: number;
		bookTitle?: string | null;
		volumeLabel?: string | null;
		initialStart: number;
		initialEnd?: number | null;
		initialNote?: string | null;
	}

	interface Props {
		open: boolean;
		target: ClipTarget | null;
		onClose?: () => void;
	}

	let { open = $bindable(false), target, onClose }: Props = $props();

	const canCreateClip = $derived(Boolean(page.data.subscriptionActive || page.data.isAdmin));

	let startSeconds = $state(0);
	let endSeconds = $state(30);
	let note = $state('');
	let creating = $state(false);
	let errorMessage = $state('');
	let createdClip = $state<{ id: string; url: string } | null>(null);
	let copiedUrl = $state(false);
	let copiedText = $state(false);

	let previewAudio: HTMLAudioElement | null = null;
	let isPreviewPlaying = $state(false);
	let previewTime = $state(0);
	let previewCandidateIndex = 0;

	let initializedKey = '';

	const maxChapterDuration = $derived(
		Math.max(CLIP_MIN_SECONDS, Math.ceil(target?.durationSeconds || 300))
	);

	$effect(() => {
		if (!open || !target) {
			initializedKey = '';
			stopPreview();
			return;
		}
		const key = `${target.chapterId}:${target.versionId ?? 'default'}:${target.initialStart}:${target.initialEnd ?? ''}:${target.initialNote ?? ''}`;
		if (key === initializedKey) return;
		initializedKey = key;

		const safeStart = Math.max(
			0,
			Math.min(maxChapterDuration - CLIP_MIN_SECONDS, Math.floor(target.initialStart || 0))
		);
		const rawEnd =
			target.initialEnd && target.initialEnd > safeStart
				? Math.floor(target.initialEnd)
				: safeStart + 30;
		const safeEnd = Math.max(
			safeStart + CLIP_MIN_SECONDS,
			Math.min(maxChapterDuration, safeStart + CLIP_MAX_SECONDS, rawEnd)
		);

		startSeconds = safeStart;
		endSeconds = safeEnd;
		note = target.initialNote?.trim() ?? '';
		errorMessage = '';
		createdClip = null;
		copiedUrl = false;
		copiedText = false;
		previewTime = safeStart;
	});

	const clipDuration = $derived(Math.max(0, endSeconds - startSeconds));
	const rangeCheck = $derived(validateClipRange(startSeconds, endSeconds, maxChapterDuration));

	const selectionLeftPct = $derived(
		maxChapterDuration > 0
			? Math.max(0, Math.min(100, (startSeconds / maxChapterDuration) * 100))
			: 0
	);
	const selectionWidthPct = $derived(
		maxChapterDuration > 0
			? Math.max(
					0,
					Math.min(100 - selectionLeftPct, ((endSeconds - startSeconds) / maxChapterDuration) * 100)
				)
			: 0
	);
	const playheadPct = $derived(
		maxChapterDuration > 0
			? Math.max(0, Math.min(100, (previewTime / maxChapterDuration) * 100))
			: 0
	);

	const fullClipUrl = $derived.by(() => {
		if (!createdClip) return '';
		const origin = typeof window !== 'undefined' ? window.location.origin : '';
		return origin + createdClip.url;
	});

	function setStart(next: number) {
		const clamped = Math.max(0, Math.min(maxChapterDuration - CLIP_MIN_SECONDS, Math.floor(next)));
		startSeconds = clamped;
		if (endSeconds < clamped + CLIP_MIN_SECONDS) {
			endSeconds = Math.min(maxChapterDuration, clamped + CLIP_MIN_SECONDS);
		} else if (endSeconds > clamped + CLIP_MAX_SECONDS) {
			endSeconds = clamped + CLIP_MAX_SECONDS;
		}
		previewTime = startSeconds;
		createdClip = null;
	}

	function setEnd(next: number) {
		const clamped = Math.max(
			startSeconds + CLIP_MIN_SECONDS,
			Math.min(maxChapterDuration, startSeconds + CLIP_MAX_SECONDS, Math.floor(next))
		);
		endSeconds = clamped;
		createdClip = null;
	}

	function stopPreview() {
		if (previewAudio) {
			previewAudio.pause();
			previewAudio.src = '';
			previewAudio = null;
		}
		isPreviewPlaying = false;
	}

	async function togglePreview() {
		if (!target?.audioUrl) return;
		if (isPreviewPlaying && previewAudio) {
			previewAudio.pause();
			isPreviewPlaying = false;
			return;
		}

		stopPreview();
		const candidates = getMediaUrlCandidates(target.audioUrl);
		if (candidates.length === 0) return;

		const audio = new Audio();
		audio.preload = 'metadata';
		previewCandidateIndex = 0;
		previewAudio = audio;

		audio.addEventListener('timeupdate', () => {
			previewTime = audio.currentTime;
			if (audio.currentTime >= endSeconds) {
				audio.pause();
				isPreviewPlaying = false;
				previewTime = startSeconds;
			}
		});
		audio.addEventListener('pause', () => {
			isPreviewPlaying = false;
		});
		audio.addEventListener('error', () => {
			if (previewCandidateIndex + 1 < candidates.length) {
				previewCandidateIndex += 1;
				audio.src = candidates[previewCandidateIndex];
				audio.load();
			} else {
				isPreviewPlaying = false;
			}
		});

		audio.src = candidates[0];
		const playStart = async () => {
			try {
				audio.currentTime = startSeconds;
				previewTime = startSeconds;
				await audio.play();
				isPreviewPlaying = true;
			} catch {
				isPreviewPlaying = false;
			}
		};

		if (audio.readyState >= 1) {
			await playStart();
		} else {
			audio.addEventListener(
				'loadedmetadata',
				() => {
					void playStart();
				},
				{ once: true }
			);
			audio.load();
		}
	}

	async function handleCreateClip() {
		if (!target || !canCreateClip || creating || !rangeCheck.ok) return;
		creating = true;
		errorMessage = '';
		try {
			const res = await fetch('/api/clips', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					chapterId: target.chapterId,
					versionId: target.versionId ?? 'default',
					startSeconds: rangeCheck.startSeconds,
					endSeconds: rangeCheck.endSeconds,
					note
				})
			});
			const payload = await res.json().catch(() => null);
			if (!res.ok) {
				errorMessage = payload?.error ?? 'Не удалось создать ссылку на фрагмент';
				return;
			}
			createdClip = { id: payload.id, url: payload.url };
			trackEvent('clip_create', {
				chapterId: target.chapterId,
				durationSeconds: rangeCheck.durationSeconds
			});
		} catch {
			errorMessage = 'Ошибка сети. Попробуйте ещё раз.';
		} finally {
			creating = false;
		}
	}

	async function copyClipLink() {
		if (!fullClipUrl || typeof navigator === 'undefined' || !navigator.clipboard) return;
		try {
			await navigator.clipboard.writeText(fullClipUrl);
			copiedUrl = true;
			trackEvent('share_copy', { kind: 'clip_link', clipId: createdClip?.id });
			setTimeout(() => (copiedUrl = false), 2000);
		} catch {
			// ignore
		}
	}

	async function copyClipQuote() {
		if (!fullClipUrl || !target || typeof navigator === 'undefined' || !navigator.clipboard) return;
		const text = buildClipShareText({
			bookTitle: target.bookTitle,
			volumeLabel: target.volumeLabel,
			chapterTitle: target.chapterTitle,
			startSeconds,
			endSeconds,
			note,
			url: fullClipUrl
		});
		try {
			await navigator.clipboard.writeText(text);
			copiedText = true;
			trackEvent('share_copy', { kind: 'clip_text', clipId: createdClip?.id });
			setTimeout(() => (copiedText = false), 2000);
		} catch {
			// ignore
		}
	}

	function handleClose() {
		stopPreview();
		open = false;
		onClose?.();
	}

	onDestroy(stopPreview);
</script>

<BaseModal
	bind:open
	title="Поделиться фрагментом"
	description={target
		? `${target.chapterTitle} · выберите отрезок от ${CLIP_MIN_SECONDS} сек до 3 мин`
		: undefined}
	widthClass="sm:max-w-lg"
	onClose={handleClose}
>
	{#if target}
		<div class="space-y-4 py-1">
			<!-- Interactive chapter timeline range visualizer -->
			<div class="space-y-3 rounded-2xl border border-border/60 bg-muted/25 p-4">
				<div class="flex flex-wrap items-center justify-between gap-2 text-xs">
					<span class="inline-flex items-center gap-1.5 font-semibold text-foreground">
						<Scissors class="h-3.5 w-3.5 text-primary" />
						<span>Выделенный отрезок</span>
					</span>
					<Badge
						variant={rangeCheck.ok ? 'secondary' : 'destructive'}
						class="font-mono text-[11px]"
					>
						{formatDuration(startSeconds)} – {formatDuration(endSeconds)} ({formatDuration(
							clipDuration
						)})
					</Badge>
				</div>

				<!-- Visual timeline bar -->
				<div class="space-y-2">
					<div class="relative h-3 w-full overflow-hidden rounded-full bg-muted">
						<div
							class="absolute top-0 h-full rounded-full bg-primary/80 transition-all"
							style="left: {selectionLeftPct}%; width: {selectionWidthPct}%;"
						></div>
						{#if isPreviewPlaying}
							<div
								class="absolute top-0 h-full w-0.5 bg-foreground"
								style="left: {playheadPct}%;"
							></div>
						{/if}
					</div>

					<!-- Dual range controls -->
					<div class="grid gap-2 sm:grid-cols-2">
						<label class="space-y-1 text-[11px] text-muted-foreground">
							<span class="flex justify-between">
								<span>Начало</span>
								<span class="font-mono text-foreground">{formatDuration(startSeconds)}</span>
							</span>
							<input
								type="range"
								min={0}
								max={Math.max(0, maxChapterDuration - CLIP_MIN_SECONDS)}
								step={1}
								value={startSeconds}
								oninput={(e) => setStart(Number(e.currentTarget.value))}
								class="w-full accent-primary"
							/>
						</label>
						<label class="space-y-1 text-[11px] text-muted-foreground">
							<span class="flex justify-between">
								<span>Конец</span>
								<span class="font-mono text-foreground">{formatDuration(endSeconds)}</span>
							</span>
							<input
								type="range"
								min={startSeconds + CLIP_MIN_SECONDS}
								max={Math.min(maxChapterDuration, startSeconds + CLIP_MAX_SECONDS)}
								step={1}
								value={endSeconds}
								oninput={(e) => setEnd(Number(e.currentTarget.value))}
								class="w-full accent-primary"
							/>
						</label>
					</div>
				</div>

				<!-- Precise timecode inputs + preview play -->
				<div class="flex flex-wrap items-end gap-2 pt-1">
					<div class="min-w-[110px] flex-1">
						<TimecodeInput
							label="Точное начало"
							value={startSeconds}
							onchange={(v) => setStart(v)}
						/>
					</div>
					<div class="min-w-[110px] flex-1">
						<TimecodeInput
							label="Точный конец"
							value={endSeconds}
							min={startSeconds + CLIP_MIN_SECONDS}
							onchange={(v) => setEnd(v)}
						/>
					</div>
					{#if target.audioUrl}
						<Button
							type="button"
							variant="secondary"
							size="sm"
							class="h-9 gap-1.5"
							onclick={togglePreview}
						>
							{#if isPreviewPlaying}
								<Pause class="h-3.5 w-3.5 fill-current" />
								<span>Стоп</span>
							{:else}
								<Play class="h-3.5 w-3.5 fill-current" />
								<span>Превью</span>
							{/if}
						</Button>
					{/if}
				</div>
			</div>

			<!-- Quote / note -->
			<label class="block space-y-1.5 text-xs">
				<span class="font-medium text-muted-foreground">Цитата или комментарий к фрагменту</span>
				<Input
					bind:value={note}
					maxlength={CLIP_MAX_NOTE_LENGTH}
					placeholder="Например: Самый напряжённый момент главы…"
				/>
			</label>

			{#if !rangeCheck.ok}
				<p class="flex items-center gap-1.5 text-xs text-destructive" role="alert">
					<TriangleAlert class="h-3.5 w-3.5 shrink-0" />
					<span>{rangeCheck.error}</span>
				</p>
			{/if}

			{#if errorMessage}
				<p
					class="flex items-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive"
					role="alert"
				>
					<TriangleAlert class="h-3.5 w-3.5 shrink-0" />
					<span>{errorMessage}</span>
				</p>
			{/if}

			{#if !canCreateClip}
				<!-- Subscription gate -->
				<div class="space-y-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
					<div class="flex items-start gap-2.5">
						<Crown class="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
						<div class="space-y-1">
							<p class="text-sm font-semibold text-foreground">
								Создание ссылок на фрагменты доступно с подпиской
							</p>
							<p class="text-xs text-muted-foreground">
								Подписчики могут вырезать любой момент (до 3 минут) и делиться красивой карточкой с
								плеером — слушать по ссылке смогут все желающие бесплатно.
							</p>
						</div>
					</div>
					<Button href={resolve('/subscription')} size="sm" class="w-full gap-1.5">
						<Crown class="h-4 w-4" />
						<span>Оформить подписку</span>
					</Button>
				</div>
			{:else if createdClip}
				<!-- Generated clip result -->
				<div class="space-y-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
					<p class="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
						Ссылка на фрагмент готова — её может прослушать любой человек!
					</p>
					<div class="flex items-center gap-2">
						<Input value={fullClipUrl} readonly class="font-mono text-xs" />
						<Button size="sm" variant="secondary" class="shrink-0 gap-1.5" onclick={copyClipLink}>
							{#if copiedUrl}
								<Check class="h-3.5 w-3.5 text-emerald-500" />
								<span>Скопировано</span>
							{:else}
								<Copy class="h-3.5 w-3.5" />
								<span>Копировать</span>
							{/if}
						</Button>
					</div>
					<div class="flex flex-wrap items-center gap-2">
						<Button size="xs" variant="outline" class="gap-1.5" onclick={copyClipQuote}>
							{#if copiedText}
								<Check class="h-3 w-3 text-emerald-500" />
								<span>Текст скопирован</span>
							{:else}
								<Copy class="h-3 w-3" />
								<span>Скопировать с цитатой</span>
							{/if}
						</Button>
						<a
							href={resolve('/clip/[id]', { id: createdClip.id })}
							target="_blank"
							rel="noopener noreferrer"
							class="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
						>
							Открыть превью
							<ExternalLink class="h-3 w-3" />
						</a>
					</div>
				</div>
			{/if}
		</div>
	{/if}

	{#snippet footer()}
		<Button variant="outline" onclick={handleClose}>Закрыть</Button>
		{#if canCreateClip && !createdClip}
			<Button onclick={handleCreateClip} disabled={creating || !rangeCheck.ok} class="gap-1.5">
				{#if creating}
					<Loader2 class="h-4 w-4 animate-spin" />
					<span>Создаём…</span>
				{:else}
					<Scissors class="h-4 w-4" />
					<span>Создать ссылку</span>
				{/if}
			</Button>
		{/if}
	{/snippet}
</BaseModal>
