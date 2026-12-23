<script lang="ts">
	import BaseModal from '$lib/components/overlay/BaseModal.svelte';
	import TimecodeInput from '$lib/components/audio/TimecodeInput.svelte';
	import BlurhashImage from '$lib/components/common/BlurhashImage.svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { Textarea } from '$lib/components/ui/textarea';
	import { CheckCircle2, Clock, Image as ImageIcon, Loader2 } from '@lucide/svelte';
	import { db, type OfflineChapter, type OfflineIllustration } from '$lib/client/db';
	import { untrack } from 'svelte';

	interface Props {
		open?: boolean;
		chapterId?: string;
		volumeId?: string;
		versionId?: string;
		initialSeconds?: number;
		initialIllustrationId?: string | null;
		chapters?: OfflineChapter[];
		illustrations?: OfflineIllustration[];
	}

	let {
		open = $bindable(false),
		chapterId = '',
		volumeId = '',
		versionId = 'default',
		initialSeconds = 0,
		initialIllustrationId = null,
		chapters = [],
		illustrations = []
	}: Props = $props();

	let localChapters = $state<OfflineChapter[]>(untrack(() => chapters));
	let localIllustrations = $state<OfflineIllustration[]>(untrack(() => illustrations));

	let selectedChapterId = $state(untrack(() => chapterId));
	let selectedIllustrationId = $state<string>(untrack(() => initialIllustrationId ?? ''));
	let timestampSeconds = $state(untrack(() => Math.max(0, Math.floor(initialSeconds))));
	let title = $state('');
	let note = $state('');
	let submitting = $state(false);
	let error = $state('');
	let submitted = $state(false);

	$effect(() => {
		if (!open) return;
		let cancelled = false;
		untrack(() => {
			submitted = false;
			error = '';
			timestampSeconds = Math.max(0, Math.floor(initialSeconds));
			selectedIllustrationId = initialIllustrationId ?? '';
			selectedChapterId = chapterId || localChapters[0]?.id || '';

			if (chapters.length > 0) {
				localChapters = chapters;
				if (!selectedChapterId && chapters[0]) selectedChapterId = chapters[0].id;
			} else if (volumeId) {
				void db.chapters
					.where('volumeId')
					.equals(volumeId)
					.sortBy('chapterNumber')
					.then((rows) => {
						if (cancelled) return;
						localChapters = rows;
						if (!selectedChapterId && rows[0]) selectedChapterId = rows[0].id;
					});
			}

			if (illustrations.length > 0) {
				localIllustrations = illustrations;
			} else if (volumeId) {
				void db.illustrations
					.where('volumeId')
					.equals(volumeId)
					.sortBy('sortOrder')
					.then((rows) => {
						if (cancelled) return;
						localIllustrations = rows;
						if (initialIllustrationId && !title) {
							const ill = rows.find((i) => i.id === initialIllustrationId);
							if (ill?.caption) title = ill.caption;
						}
					});
			}

			if (initialIllustrationId && !title) {
				const ill = (illustrations.length ? illustrations : localIllustrations).find(
					(i) => i.id === initialIllustrationId
				);
				if (ill?.caption) title = ill.caption;
			}
		});
		return () => {
			cancelled = true;
		};
	});

	let volumeTitles = $state<Record<string, string>>({});
	$effect(() => {
		if (!open) return;
		const ids = [...new Set(localChapters.map((chapter) => chapter.volumeId).filter(Boolean))];
		if (ids.length === 0) {
			volumeTitles = {};
			return;
		}
		let cancelled = false;
		void Promise.all(
			ids.map(async (id) => {
				const volume = await db.volumes.get(id);
				return [id, volume?.title ?? ''] as const;
			})
		).then((entries) => {
			if (!cancelled) volumeTitles = Object.fromEntries(entries);
		});
		return () => {
			cancelled = true;
		};
	});
	const chapterGroups = $derived.by(() => {
		const groups: { id: string; title: string; chapters: OfflineChapter[] }[] = [];
		for (const chapter of localChapters) {
			let group = groups.find((candidate) => candidate.id === chapter.volumeId);
			if (!group) {
				group = {
					id: chapter.volumeId,
					title: volumeTitles[chapter.volumeId] ?? '',
					chapters: []
				};
				groups.push(group);
			}
			group.chapters.push(chapter);
		}
		return groups;
	});

	const selectedChapter = $derived(localChapters.find((c) => c.id === selectedChapterId) ?? null);
	const selectedVolumeTitle = $derived(
		selectedChapter ? (volumeTitles[selectedChapter.volumeId] ?? '') : ''
	);
	const maxDuration = $derived(
		selectedChapter?.durationSeconds && selectedChapter.durationSeconds > 0
			? Math.ceil(selectedChapter.durationSeconds)
			: 86_400
	);

	function handleSelectIllustration(illId: string) {
		selectedIllustrationId = selectedIllustrationId === illId ? '' : illId;
		if (selectedIllustrationId && !title.trim()) {
			const ill = localIllustrations.find((i) => i.id === selectedIllustrationId);
			if (ill?.caption) title = ill.caption.slice(0, 120);
		}
	}

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		if (submitting) return;
		error = '';

		const cleanTitle = title.trim();
		if (!selectedChapterId) {
			error = 'Выберите главу';
			return;
		}
		if (!cleanTitle) {
			error = 'Укажите название момента';
			return;
		}

		submitting = true;
		try {
			const res = await fetch('/api/moments/submissions', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					chapterId: selectedChapterId,
					versionId: versionId || 'default',
					illustrationId: selectedIllustrationId || null,
					title: cleanTitle,
					timestampSeconds,
					note: note.trim() || null
				})
			});
			const payload = await res.json().catch(() => null);
			if (!res.ok) {
				throw new Error(payload?.message ?? 'Не удалось отправить предложение');
			}
			submitted = true;
			title = '';
			note = '';
		} catch (e) {
			error = e instanceof Error ? e.message : 'Ошибка отправки предложения';
		} finally {
			submitting = false;
		}
	}
</script>

<BaseModal
	bind:open
	title="Предложить таймкод"
	description="Предложение таймкода будет отправлено на проверку администратору перед публикацией."
	widthClass="sm:max-w-lg"
>
	{#if submitted}
		<div class="flex flex-col items-center gap-3 py-6 text-center">
			<CheckCircle2 class="h-10 w-10 text-emerald-500" />
			<div>
				<p class="text-sm font-semibold">Предложение отправлено</p>
				<p class="mt-1 text-xs text-muted-foreground">
					Спасибо! После проверки администратором таймкод появится в плеере.
				</p>
			</div>
			<div class="flex gap-2 pt-2">
				<Button type="button" variant="outline" size="sm" onclick={() => (submitted = false)}>
					Предложить ещё
				</Button>
				<Button type="button" size="sm" onclick={() => (open = false)}>Закрыть</Button>
			</div>
		</div>
	{:else}
		<form class="space-y-4" onsubmit={handleSubmit}>
			{#if error}
				<p
					class="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
					role="alert"
				>
					{error}
				</p>
			{/if}

			{#if localChapters.length > 0}
				<div class="space-y-1.5">
					<Label for="moment-submit-chapter" class="text-xs">Том и глава</Label>
					<select
						id="moment-submit-chapter"
						class="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
						bind:value={selectedChapterId}
					>
						{#each chapterGroups as group (group.id)}
							<optgroup label={group.title ? `Том «${group.title}»` : 'Том'}>
								{#each group.chapters as ch (ch.id)}
									<option value={ch.id}>№{ch.chapterNumber} · {ch.title}</option>
								{/each}
							</optgroup>
						{/each}
					</select>
					{#if selectedChapter}
						<p class="text-[10px] text-muted-foreground">
							{selectedVolumeTitle ? `Том «${selectedVolumeTitle}» · ` : ''}{selectedChapter.title}
						</p>
					{/if}
				</div>
			{/if}

			<div class="grid gap-3 sm:grid-cols-2">
				<div class="space-y-1.5">
					<Label for="moment-submit-time" class="text-xs">
						<Clock class="mr-1 inline h-3 w-3" />
						Таймкод
					</Label>
					<TimecodeInput
						id="moment-submit-time"
						value={timestampSeconds}
						max={maxDuration}
						step={1}
						onchange={(sec) => (timestampSeconds = sec)}
					/>
				</div>

				<div class="space-y-1.5">
					<Label for="moment-submit-title" class="text-xs">Название момента</Label>
					<Input
						id="moment-submit-title"
						bind:value={title}
						maxlength={120}
						placeholder="Например: Встреча с ..."
						required
					/>
				</div>
			</div>

			{#if localIllustrations.length > 0}
				<div class="space-y-1.5">
					<Label class="text-xs">
						<ImageIcon class="mr-1 inline h-3 w-3" />
						Привязать иллюстрацию (необязательно)
					</Label>
					<div class="flex max-h-28 gap-2 overflow-x-auto pb-1">
						{#each localIllustrations as ill (ill.id)}
							{@const active = selectedIllustrationId === ill.id}
							<button
								type="button"
								class="relative h-20 w-16 shrink-0 overflow-hidden rounded-lg border transition {active
									? 'border-primary ring-2 ring-primary'
									: 'border-border/60 opacity-75 hover:opacity-100'}"
								title={ill.caption || 'Иллюстрация'}
								aria-label={ill.caption || 'Выбрать иллюстрацию'}
								aria-pressed={active}
								onclick={() => handleSelectIllustration(ill.id)}
							>
								<BlurhashImage
									src={ill.imageUrl}
									blurhash={ill.blurhash}
									alt={ill.caption || ''}
									class="h-full w-full"
									loading="lazy"
								/>
							</button>
						{/each}
					</div>
				</div>
			{/if}

			<div class="space-y-1.5">
				<Label for="moment-submit-note" class="text-xs"
					>Комментарий модератору (необязательно)</Label
				>
				<Textarea
					id="moment-submit-note"
					bind:value={note}
					rows={2}
					maxlength={300}
					placeholder="Уточнение по сцене или версии озвучки"
				/>
			</div>

			<div class="flex justify-end gap-2 pt-1">
				<Button type="button" variant="outline" onclick={() => (open = false)}>Отмена</Button>
				<Button type="submit" disabled={submitting}>
					{#if submitting}
						<Loader2 class="mr-1.5 h-3.5 w-3.5 animate-spin" />
					{/if}
					Отправить на проверку
				</Button>
			</div>
		</form>
	{/if}
</BaseModal>
