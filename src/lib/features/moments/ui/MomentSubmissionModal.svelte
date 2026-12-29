<script lang="ts">
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { AdaptiveNavigator, type NavApi, type NavItem } from '$lib/shared/ui/adaptive-navigation';
	import { isCompactViewport, subscribeCompactViewport } from '$lib/shared/lib/device';
	import { Button } from '$lib/shared/ui/button';
	import { Check } from '@lucide/svelte';
	import CoverGallery from '$lib/features/broadcasts/ui/CoverGallery.svelte';
	import {
		BookmarkEditorRangePanel,
		type EditorRange
	} from '$lib/features/bookmarks/ui/bookmark-parts';
	import { db, type OfflineChapter, type OfflineIllustration } from '$lib/features/offline-db';
	import { untrack } from 'svelte';
	import {
		MomentSubmissionForm,
		MomentSubmissionSuccess,
		groupMomentChapters,
		momentCaptionTitle,
		momentMaxDuration,
		momentSubmissionPayload,
		momentValidationError,
		toggleMomentIllustration
	} from '$lib/features/moments/ui/moment-parts';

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
	let editorRange = $state<EditorRange>({
		startSeconds: untrack(() => Math.max(0, Math.floor(initialSeconds))),
		hasEnd: false,
		endSeconds: untrack(() => Math.max(0, Math.floor(initialSeconds)))
	});
	let compact = $state(isCompactViewport());

	$effect(() => {
		if (typeof window === 'undefined') return;
		return subscribeCompactViewport((next) => (compact = next));
	});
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
			const start = Math.max(0, Math.floor(initialSeconds));
			editorRange = { startSeconds: start, hasEnd: false, endSeconds: start };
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
							const caption = momentCaptionTitle(
								rows.find((i) => i.id === initialIllustrationId)?.caption
							);
							if (caption) title = caption;
						}
					});
			}

			if (initialIllustrationId && !title) {
				const ill = (illustrations.length ? illustrations : localIllustrations).find(
					(i) => i.id === initialIllustrationId
				);
				const caption = momentCaptionTitle(ill?.caption);
				if (caption) title = caption;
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

	const selectedChapter = $derived(localChapters.find((c) => c.id === selectedChapterId) ?? null);
	const maxDuration = $derived(momentMaxDuration(selectedChapter?.durationSeconds));
	const chapterGroups = $derived(groupMomentChapters(localChapters, volumeTitles));
	const coverOptions = $derived(
		localIllustrations.map((illustration) => ({
			url: illustration.imageUrl,
			label: illustration.caption || 'Иллюстрация'
		}))
	);
	const coverValue = $derived(
		localIllustrations.find((illustration) => illustration.id === selectedIllustrationId)
			?.imageUrl ?? ''
	);

	$effect(() => {
		if (editorRange.startSeconds > maxDuration) editorRange.startSeconds = maxDuration;
	});

	function selectCover(url: string) {
		const match = localIllustrations.find((illustration) => illustration.imageUrl === url);
		handleSelectIllustration(match?.id ?? '');
	}

	function handleSelectIllustration(illId: string) {
		selectedIllustrationId = toggleMomentIllustration(selectedIllustrationId, illId);
		if (selectedIllustrationId && !title.trim()) {
			const ill = localIllustrations.find((i) => i.id === selectedIllustrationId);
			const caption = momentCaptionTitle(ill?.caption);
			if (caption) title = caption;
		}
	}

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		if (submitting) return;
		error = '';

		const validation = momentValidationError({
			chapterId: selectedChapterId,
			title
		});
		if (validation) {
			error = validation;
			return;
		}

		submitting = true;
		try {
			const res = await fetch('/api/moments/submissions', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(
					momentSubmissionPayload({
						chapterId: selectedChapterId,
						versionId,
						illustrationId: selectedIllustrationId,
						title,
						timestampSeconds: editorRange.startSeconds,
						note
					})
				)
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

{#snippet mainLayer(api: NavApi)}
	{#if submitted}
		<MomentSubmissionSuccess
			onProposeMore={() => (submitted = false)}
			onClose={() => (open = false)}
		/>
	{:else}
		<MomentSubmissionForm
			{error}
			{submitting}
			bind:chapterId={selectedChapterId}
			bind:range={editorRange}
			bind:title
			bind:note
			{selectedIllustrationId}
			chapters={localChapters}
			illustrations={localIllustrations}
			{volumeTitles}
			{maxDuration}
			onSelectIllustration={handleSelectIllustration}
			onsubmit={handleSubmit}
			onCancel={() => (open = false)}
			mobile={compact}
			onOpenLayer={(layer) => api.push(layer)}
		/>
	{/if}
{/snippet}

{#snippet chapterLayer(api: NavApi)}
	<div class="grid gap-1" role="group" aria-label="Выбор главы">
		{#each chapterGroups as group (group.id)}
			{#if group.title}
				<p class="px-3 pt-3 pb-1 text-xs font-semibold text-muted-foreground">{group.title}</p>
			{/if}
			{#each group.chapters as chapter (chapter.id)}
				<button
					type="button"
					aria-pressed={chapter.id === selectedChapterId}
					class="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left text-sm font-medium transition {chapter.id ===
					selectedChapterId
						? 'bg-primary/10 text-primary'
						: 'text-foreground hover:bg-muted/60'}"
					onclick={() => {
						selectedChapterId = chapter.id;
						api.back();
					}}
				>
					<span class="min-w-0 flex-1">№{chapter.chapterNumber} · {chapter.title}</span>
					{#if chapter.id === selectedChapterId}<Check class="size-4 shrink-0" />{/if}
				</button>
			{/each}
		{/each}
	</div>
{/snippet}

{#snippet timecodeLayer(api: NavApi)}
	<div class="space-y-4 pb-1">
		<BookmarkEditorRangePanel
			bind:range={editorRange}
			previewTime={editorRange.startSeconds}
			{maxDuration}
			isPreviewPlaying={false}
			canPreview={false}
			onTogglePreview={() => {}}
			borderless
			showEndToggle={false}
		/>
		<Button type="button" class="w-full" onclick={() => api.back()}>Готово</Button>
	</div>
{/snippet}

{#snippet illustrationLayer(api: NavApi)}
	<div class="space-y-4 pb-1">
		<CoverGallery
			options={coverOptions}
			value={coverValue}
			onSelect={(url) => {
				selectCover(url);
				api.back();
			}}
		/>
	</div>
{/snippet}

{#if compact}
	<AdaptiveNavigator
		bind:open
		initialId="main"
		ariaLabel="Предложить таймкод"
		onClose={() => (open = false)}
		items={[
			{
				id: 'main',
				title: 'Предложить таймкод',
				description:
					'Предложение таймкода будет отправлено на проверку администратору перед публикацией.',
				isRoot: true,
				content: mainLayer,
				mobile: { presentation: 'replace' }
			},
			{
				id: 'chapter',
				title: 'Выбор главы',
				content: chapterLayer,
				mobile: { presentation: 'replace' }
			},
			{
				id: 'timecode',
				title: 'Выбор таймкода',
				content: timecodeLayer,
				mobile: { presentation: 'replace' }
			},
			{
				id: 'illustration',
				title: 'Выбор иллюстрации',
				content: illustrationLayer,
				mobile: { presentation: 'replace' }
			}
		] as NavItem[]}
	/>
{:else}
	<BaseModal
		bind:open
		title="Предложить таймкод"
		description="Предложение таймкода будет отправлено на проверку администратору перед публикацией."
		widthClass="sm:max-w-lg"
	>
		{@render mainLayer({} as NavApi)}
	</BaseModal>
{/if}
