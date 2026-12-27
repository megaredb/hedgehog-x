<script lang="ts">
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { db, type OfflineChapter, type OfflineIllustration } from '$lib/features/offline-db';
	import { untrack } from 'svelte';
	import {
		MomentSubmissionForm,
		MomentSubmissionSuccess,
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
						timestampSeconds,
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

<BaseModal
	mobileDrawer
	bind:open
	title="Предложить таймкод"
	description="Предложение таймкода будет отправлено на проверку администратору перед публикацией."
	widthClass="sm:max-w-lg"
>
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
			bind:timestampSeconds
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
		/>
	{/if}
</BaseModal>
