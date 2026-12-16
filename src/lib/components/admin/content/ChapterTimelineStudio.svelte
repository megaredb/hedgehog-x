<script lang="ts">
	import { deserialize, enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { untrack } from 'svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import ConfirmModal from '$lib/components/overlay/ConfirmModal.svelte';
	import TimecodeInput from '$lib/components/audio/TimecodeInput.svelte';
	import BlurhashImage from '$lib/components/common/BlurhashImage.svelte';
	import { preserveScroll } from '$lib/utils/preserve-scroll';
	import { formatDuration } from '$lib/utils/time';
	import {
		Clock,
		Image as ImageIcon,
		Pause,
		Play,
		Plus,
		RotateCcw,
		RotateCw,
		Save,
		Trash2
	} from '@lucide/svelte';
	import type {
		AdminAudioVersion,
		AdminChapterMoment,
		AdminChapterOption,
		AdminIllustration
	} from './types';

	interface VolumeTrackRow {
		id: string;
		chapterId: string;
		versionId: string;
		title: string;
		audioUrl: string;
		durationSeconds: number;
	}

	interface Props {
		chapters: AdminChapterOption[];
		volumeTracks: VolumeTrackRow[];
		audioVersions: AdminAudioVersion[];
		illustrations: AdminIllustration[];
		moments: AdminChapterMoment[];
		onToast: (kind: 'success' | 'error', text: string) => void;
	}

	let { chapters, volumeTracks, audioVersions, illustrations, moments, onToast }: Props = $props();

	let selectedChapterId = $state(untrack(() => chapters[0]?.id ?? ''));
	let selectedVersionId = $state('default');

	$effect(() => {
		if (!chapters.some((c) => c.id === selectedChapterId)) {
			selectedChapterId = chapters[0]?.id ?? '';
		}
	});

	const selectedChapter = $derived(chapters.find((c) => c.id === selectedChapterId) ?? null);
	const availableChapterVersions = $derived(
		volumeTracks.filter((t) => t.chapterId === selectedChapterId)
	);

	$effect(() => {
		if (
			selectedVersionId !== 'default' &&
			!availableChapterVersions.some((v) => v.versionId === selectedVersionId)
		) {
			selectedVersionId = 'default';
		}
	});

	const activeTrack = $derived(
		selectedVersionId === 'default'
			? null
			: (availableChapterVersions.find((v) => v.versionId === selectedVersionId) ?? null)
	);
	const audioSrc = $derived(activeTrack?.audioUrl ?? selectedChapter?.audioUrl ?? '');
	const chapterDuration = $derived(
		Math.max(0, activeTrack?.durationSeconds ?? selectedChapter?.durationSeconds ?? 0)
	);

	const filteredMoments = $derived(
		moments
			.filter(
				(m) => m.chapterId === selectedChapterId && (m.versionId || 'default') === selectedVersionId
			)
			.sort((a, b) => a.timestampSeconds - b.timestampSeconds || a.sortOrder - b.sortOrder)
	);

	// Embedded player state
	let audioEl = $state<HTMLAudioElement | null>(null);
	let isPlaying = $state(false);
	let currentTime = $state(0);
	let mediaDuration = $state(0);
	let playbackRate = $state(1);

	const effectiveDuration = $derived(mediaDuration > 0 ? mediaDuration : chapterDuration);

	$effect(() => {
		if (audioEl) {
			audioEl.playbackRate = playbackRate;
		}
	});

	$effect(() => {
		// Reset playhead when chapter/version changes
		void [selectedChapterId, selectedVersionId];
		currentTime = 0;
		mediaDuration = 0;
		isPlaying = false;
	});

	function togglePlay() {
		if (!audioEl || !audioSrc) return;
		if (audioEl.paused) void audioEl.play().catch(() => {});
		else audioEl.pause();
	}

	function seekTo(seconds: number) {
		if (!audioEl) return;
		const clamped = Math.max(
			0,
			effectiveDuration > 0 ? Math.min(seconds, effectiveDuration) : seconds
		);
		audioEl.currentTime = clamped;
		currentTime = clamped;
	}

	function handleBarClick(event: MouseEvent) {
		if (!effectiveDuration) return;
		const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
		const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
		seekTo(ratio * effectiveDuration);
	}

	// Quick add state
	let quickMomentOpen = $state(false);
	let quickMomentTitle = $state('');
	let quickMomentSeconds = $state(0);
	let quickIllustrationPickerOpen = $state(false);
	let quickSaving = $state(false);

	// Inline edit drafts
	let titleDrafts = $state<Record<string, string>>({});
	let timeDrafts = $state<Record<string, number>>({});
	let illDrafts = $state<Record<string, string>>({});

	function draftTitle(m: AdminChapterMoment): string {
		return titleDrafts[m.id] ?? m.title;
	}
	function draftTime(m: AdminChapterMoment): number {
		return timeDrafts[m.id] ?? Math.round(m.timestampSeconds);
	}
	function draftIllustrationId(m: AdminChapterMoment): string {
		return illDrafts[m.id] ?? m.illustrationId ?? '';
	}

	const illustrationById = $derived(new Map(illustrations.map((i) => [i.id, i])));

	function openQuickMoment() {
		quickMomentSeconds = Math.floor(currentTime);
		quickMomentTitle = '';
		quickIllustrationPickerOpen = false;
		quickMomentOpen = true;
	}

	async function pinIllustrationAtPlayhead(ill: AdminIllustration) {
		if (!selectedChapterId || quickSaving) return;
		quickSaving = true;
		try {
			const form = new FormData();
			form.set('chapterId', selectedChapterId);
			form.set('versionId', selectedVersionId);
			form.set('title', ill.caption?.trim() || 'Иллюстрация');
			form.set('timestampSeconds', String(Math.floor(currentTime)));
			form.set('illustrationId', ill.id);
			const res = await fetch('?/momentSave', { method: 'POST', body: form });
			const result = deserialize(await res.text());
			if (!res.ok || result.type !== 'success') {
				const err =
					result.type === 'failure'
						? (result.data as { error?: string } | undefined)?.error
						: undefined;
				onToast('error', err ?? 'Не удалось привязать иллюстрацию');
				return;
			}
			quickIllustrationPickerOpen = false;
			onToast('success', 'Иллюстрация закреплена в таймлайне');
			await preserveScroll(() => invalidateAll());
		} finally {
			quickSaving = false;
		}
	}

	const momentSaveEnhance: SubmitFunction = () => {
		return async ({ result, update }) => {
			if (result.type === 'success') {
				await preserveScroll(() => update({ reset: false }));
				quickMomentOpen = false;
				quickMomentTitle = '';
				onToast('success', 'Момент сохранён');
			} else if (result.type === 'failure') {
				const err = (result.data as { error?: string } | undefined)?.error;
				onToast('error', err ?? 'Ошибка сохранения момента');
			}
		};
	};

	// Delete confirm
	let deleteTarget = $state<AdminChapterMoment | null>(null);
	let deleteConfirmOpen = $state(false);
	let deleteForm = $state<HTMLFormElement | null>(null);

	function requestDelete(moment: AdminChapterMoment) {
		deleteTarget = moment;
		deleteConfirmOpen = true;
	}

	function confirmDelete() {
		deleteConfirmOpen = false;
		deleteForm?.requestSubmit();
	}

	const momentDeleteEnhance: SubmitFunction = () => {
		return async ({ result, update }) => {
			if (result.type === 'success') {
				deleteTarget = null;
				await preserveScroll(() => update({ reset: false }));
				onToast('success', 'Момент удалён');
			} else {
				onToast('error', 'Не удалось удалить момент');
			}
		};
	};

	function versionLabel(versionId: string): string {
		if (versionId === 'default') return 'Основная озвучка';
		return audioVersions.find((v) => v.id === versionId)?.label ?? versionId;
	}
</script>

<div class="space-y-4">
	{#if chapters.length === 0}
		<p class="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
			Сначала добавьте хотя бы одну главу в этом томе.
		</p>
	{:else}
		<!-- Chapter & Version selector -->
		<div class="grid gap-3 rounded-xl border border-border/60 bg-muted/20 p-3 sm:grid-cols-2">
			<label class="space-y-1 text-xs">
				<span class="font-medium text-muted-foreground">Глава</span>
				<select
					class="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
					bind:value={selectedChapterId}
				>
					{#each chapters as ch (ch.id)}
						<option value={ch.id}>
							{ch.chapterNumber}: {ch.title} ({formatDuration(ch.durationSeconds)})
						</option>
					{/each}
				</select>
			</label>

			<label class="space-y-1 text-xs">
				<span class="font-medium text-muted-foreground">Версия озвучки</span>
				<select
					class="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
					bind:value={selectedVersionId}
				>
					<option value="default">Основная озвучка (default)</option>
					{#each availableChapterVersions as ver (ver.id)}
						<option value={ver.versionId}>{versionLabel(ver.versionId)}</option>
					{/each}
				</select>
			</label>
		</div>

		<!-- Embedded Studio Audio Player -->
		<div class="space-y-3 rounded-xl border border-border/60 bg-card p-4">
			<audio
				bind:this={audioEl}
				src={audioSrc}
				preload="metadata"
				onplay={() => (isPlaying = true)}
				onpause={() => (isPlaying = false)}
				onended={() => (isPlaying = false)}
				ondurationchange={() => {
					if (audioEl && Number.isFinite(audioEl.duration)) mediaDuration = audioEl.duration;
				}}
				ontimeupdate={() => {
					if (audioEl) currentTime = audioEl.currentTime;
				}}
			></audio>

			<div class="flex flex-wrap items-center justify-between gap-2">
				<div class="flex items-center gap-1.5">
					<Button
						type="button"
						size="icon-sm"
						variant="outline"
						onclick={() => seekTo(currentTime - 5)}
						disabled={!audioSrc}
						title="-5 секунд"
					>
						<RotateCcw class="h-3.5 w-3.5" />
					</Button>
					<Button type="button" size="sm" class="gap-1.5" onclick={togglePlay} disabled={!audioSrc}>
						{#if isPlaying}
							<Pause class="h-3.5 w-3.5" />
							Пауза
						{:else}
							<Play class="h-3.5 w-3.5" />
							Слушать
						{/if}
					</Button>
					<Button
						type="button"
						size="icon-sm"
						variant="outline"
						onclick={() => seekTo(currentTime + 5)}
						disabled={!audioSrc}
						title="+5 секунд"
					>
						<RotateCw class="h-3.5 w-3.5" />
					</Button>
				</div>

				<div class="flex items-center gap-1.5">
					<span class="font-mono text-xs tabular-nums">
						{formatDuration(currentTime)} / {formatDuration(effectiveDuration)}
					</span>
					<div class="flex rounded-md border border-input p-0.5">
						{#each [1, 1.25, 1.5, 2] as rate (rate)}
							<button
								type="button"
								class="rounded px-1.5 py-0.5 text-[11px] font-medium transition {playbackRate ===
								rate
									? 'bg-primary text-primary-foreground'
									: 'text-muted-foreground hover:text-foreground'}"
								onclick={() => (playbackRate = rate)}
							>
								{rate}×
							</button>
						{/each}
					</div>
				</div>
			</div>

			<!-- Timeline bar with clickable pins -->
			<div class="space-y-1">
				<div
					role="slider"
					tabindex="0"
					aria-label="Позиция в главе"
					aria-valuemin={0}
					aria-valuemax={Math.max(1, Math.round(effectiveDuration))}
					aria-valuenow={Math.round(currentTime)}
					class="relative h-5 w-full cursor-pointer rounded-full bg-muted/60"
					onclick={handleBarClick}
					onkeydown={(e) => {
						if (e.key === 'ArrowLeft') seekTo(currentTime - 5);
						if (e.key === 'ArrowRight') seekTo(currentTime + 5);
					}}
				>
					<div
						class="h-full rounded-full bg-primary/30 transition-[width]"
						style="width: {effectiveDuration > 0
							? Math.min(100, (currentTime / effectiveDuration) * 100)
							: 0}%"
					></div>
					{#each filteredMoments as m (m.id)}
						{@const left =
							effectiveDuration > 0
								? Math.max(0, Math.min(100, (m.timestampSeconds / effectiveDuration) * 100))
								: 0}
						<button
							type="button"
							class="absolute top-1/2 h-4 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full shadow ring-1 ring-background transition hover:scale-125 {m.illustrationId
								? 'bg-violet-500'
								: 'bg-emerald-500'}"
							style="left: {left}%"
							title={`${m.title} (${formatDuration(m.timestampSeconds)})`}
							onclick={(e) => {
								e.stopPropagation();
								seekTo(m.timestampSeconds);
							}}
						></button>
					{/each}
				</div>
				<div class="flex items-center justify-between text-[10px] text-muted-foreground">
					<span>Зелёные — моменты · Фиолетовые — иллюстрации</span>
					<span>{filteredMoments.length} в этой версии</span>
				</div>
			</div>

			<!-- 1-click pin buttons -->
			<div class="flex flex-wrap items-center gap-2 border-t border-border/50 pt-3">
				<Button type="button" size="sm" variant="default" class="gap-1.5" onclick={openQuickMoment}>
					<Plus class="h-3.5 w-3.5" />
					Момент в {formatDuration(currentTime)}
				</Button>
				{#if illustrations.length > 0}
					<Button
						type="button"
						size="sm"
						variant="outline"
						class="gap-1.5"
						onclick={() => {
							quickMomentOpen = false;
							quickIllustrationPickerOpen = !quickIllustrationPickerOpen;
						}}
					>
						<ImageIcon class="h-3.5 w-3.5" />
						Привязать иллюстрацию в {formatDuration(currentTime)}
					</Button>
				{/if}
			</div>

			{#if quickMomentOpen}
				<form
					method="POST"
					action="?/momentSave"
					use:enhance={momentSaveEnhance}
					class="grid gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 sm:grid-cols-[1fr_170px_auto]"
				>
					<input type="hidden" name="chapterId" value={selectedChapterId} />
					<input type="hidden" name="versionId" value={selectedVersionId} />
					<input type="hidden" name="timestampSeconds" value={quickMomentSeconds} />
					<Input
						name="title"
						bind:value={quickMomentTitle}
						placeholder="Название момента (например: Встреча у реки)"
						maxlength={255}
						required
					/>
					<TimecodeInput
						value={quickMomentSeconds}
						max={Math.max(1, Math.ceil(effectiveDuration || 86_400))}
						step={1}
						onchange={(sec) => (quickMomentSeconds = sec)}
					/>
					<div class="flex items-center gap-1.5">
						<Button type="submit" size="sm">Добавить</Button>
						<Button
							type="button"
							size="sm"
							variant="ghost"
							onclick={() => (quickMomentOpen = false)}
						>
							Отмена
						</Button>
					</div>
				</form>
			{/if}

			{#if quickIllustrationPickerOpen}
				<div class="space-y-2 rounded-lg border border-border/60 bg-muted/20 p-3">
					<p class="text-xs font-medium">
						Выберите иллюстрацию для вставки в {formatDuration(currentTime)}:
					</p>
					<div class="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-6">
						{#each illustrations as ill (ill.id)}
							<button
								type="button"
								disabled={quickSaving}
								class="group relative overflow-hidden rounded-lg border border-border/60 text-left transition hover:border-primary"
								onclick={() => void pinIllustrationAtPlayhead(ill)}
							>
								<div class="aspect-square w-full bg-muted">
									<BlurhashImage
										src={ill.imageUrl}
										blurhash={ill.blurhash}
										alt={ill.caption || 'Иллюстрация'}
										class="h-full w-full"
										loading="lazy"
									/>
								</div>
								{#if ill.caption}
									<p class="truncate p-1 text-[10px]">{ill.caption}</p>
								{/if}
							</button>
						{/each}
					</div>
				</div>
			{/if}
		</div>

		<!-- Moments list -->
		{#if filteredMoments.length === 0}
			<div
				class="flex flex-col items-center gap-1.5 rounded-xl border border-dashed py-10 text-center"
			>
				<Clock class="h-6 w-6 text-muted-foreground/60" />
				<p class="text-sm font-medium">В этой главе пока нет моментов</p>
				<p class="text-xs text-muted-foreground">
					Включите воспроизведение выше и нажмите «Момент» или «Привязать иллюстрацию».
				</p>
			</div>
		{:else}
			<div class="space-y-2">
				{#each filteredMoments as moment (moment.id)}
					{@const linkedIll = moment.illustrationId
						? illustrationById.get(moment.illustrationId)
						: undefined}
					<form
						method="POST"
						action="?/momentSave"
						use:enhance={momentSaveEnhance}
						class="flex flex-wrap items-center gap-2 rounded-xl border border-border/50 bg-card p-2.5"
					>
						<input type="hidden" name="id" value={moment.id} />
						<input type="hidden" name="chapterId" value={moment.chapterId} />
						<input type="hidden" name="versionId" value={moment.versionId} />
						<input type="hidden" name="timestampSeconds" value={draftTime(moment)} />
						<input type="hidden" name="illustrationId" value={draftIllustrationId(moment)} />

						<button
							type="button"
							class="shrink-0 rounded-md bg-muted px-2 py-1 font-mono text-xs font-medium text-primary hover:bg-primary/10"
							onclick={() => seekTo(moment.timestampSeconds)}
							title="Перемотать плеер"
						>
							{formatDuration(moment.timestampSeconds)}
						</button>

						{#if linkedIll}
							<div class="h-9 w-9 shrink-0 overflow-hidden rounded border border-border/50">
								<BlurhashImage
									src={linkedIll.imageUrl}
									blurhash={linkedIll.blurhash}
									alt={linkedIll.caption || ''}
									class="h-full w-full"
									loading="lazy"
								/>
							</div>
						{/if}

						<Input
							name="title"
							class="h-8 min-w-[180px] flex-1 text-xs"
							value={draftTitle(moment)}
							oninput={(e) => (titleDrafts[moment.id] = e.currentTarget.value)}
							maxlength={255}
							required
						/>

						<TimecodeInput
							value={draftTime(moment)}
							max={Math.max(1, Math.ceil(effectiveDuration || 86_400))}
							step={1}
							onchange={(sec) => (timeDrafts[moment.id] = sec)}
						/>

						<select
							class="h-8 max-w-[160px] rounded-md border border-input bg-background px-2 text-xs"
							value={draftIllustrationId(moment)}
							onchange={(e) => (illDrafts[moment.id] = e.currentTarget.value)}
						>
							<option value="">Без иллюстрации</option>
							{#each illustrations as ill (ill.id)}
								<option value={ill.id}>
									{ill.caption ? ill.caption.slice(0, 32) : `Илл. № ${ill.sortOrder}`}
								</option>
							{/each}
						</select>

						<div class="flex items-center gap-1">
							<Button type="submit" size="icon-xs" variant="outline" title="Сохранить">
								<Save class="h-3.5 w-3.5" />
							</Button>
							<Button
								type="button"
								size="icon-xs"
								variant="ghost"
								class="text-destructive hover:text-destructive"
								title="Удалить момент"
								onclick={() => requestDelete(moment)}
							>
								<Trash2 class="h-3.5 w-3.5" />
							</Button>
						</div>
					</form>
				{/each}
			</div>
		{/if}
	{/if}
</div>

<form
	bind:this={deleteForm}
	method="POST"
	action="?/momentDelete"
	use:enhance={momentDeleteEnhance}
	class="hidden"
>
	<input type="hidden" name="id" value={deleteTarget?.id ?? ''} />
</form>

<ConfirmModal
	bind:open={deleteConfirmOpen}
	title="Удалить момент?"
	description={deleteTarget
		? `Удалить таймкод «${deleteTarget.title}» (${formatDuration(deleteTarget.timestampSeconds)})?`
		: ''}
	confirmLabel="Удалить"
	cancelLabel="Отмена"
	destructive={true}
	onConfirm={confirmDelete}
	onCancel={() => {
		deleteConfirmOpen = false;
		deleteTarget = null;
	}}
/>
