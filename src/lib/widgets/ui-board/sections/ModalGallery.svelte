<script lang="ts">
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';
	import BoardSection from '../parts/BoardSection.svelte';
	import Specimen from '../parts/Specimen.svelte';
	import LiveModalFrame from './modal-parts/LiveModalFrame.svelte';
	import { BaseModal, ConfirmModal } from '$lib/shared/ui/overlay';
	import { Button } from '$lib/shared/ui/button';
	import TelegramStickerImportDialog from '$lib/features/admin/ui/broadcasts/TelegramStickerImportDialog.svelte';
	import BookDialog from '$lib/features/admin/ui/content/BookDialog.svelte';
	import ChapterDialog from '$lib/features/admin/ui/content/ChapterDialog.svelte';
	import DriveImportDialog from '$lib/features/admin/ui/content/DriveImportDialog.svelte';
	import IllustrationDialog from '$lib/features/admin/ui/content/IllustrationDialog.svelte';
	import MediaLightbox from '$lib/features/admin/ui/content/MediaLightbox.svelte';
	import R2FilePicker from '$lib/features/admin/ui/content/R2FilePicker.svelte';
	import VolumeCreateDialog from '$lib/features/admin/ui/content/VolumeCreateDialog.svelte';
	import GuestAuthModal from '$lib/features/auth/ui/GuestAuthModal.svelte';
	import GuestDataAdoptionModal from '$lib/features/auth/ui/GuestDataAdoptionModal.svelte';
	import BookmarkEditorModal from '$lib/features/bookmarks/ui/BookmarkEditorModal.svelte';
	import BroadcastChapterPickerDialog from '$lib/features/broadcasts/ui/BroadcastChapterPickerDialog.svelte';
	import MomentSubmissionModal from '$lib/features/moments/ui/MomentSubmissionModal.svelte';
	import ShareModal from '$lib/features/share/ui/ShareModal.svelte';
	import BoostySupportModal from '$lib/features/support/ui/BoostySupportModal.svelte';
	import SupportCardModal from '$lib/features/support/ui/SupportCardModal.svelte';
	import VolumeCompletionModal from '$lib/features/volume/ui/VolumeCompletionModal.svelte';
	import { guestAdoption } from '$lib/features/services';
	import type {
		OfflineBook,
		OfflineChapter,
		OfflineIllustration,
		OfflineVolume
	} from '$lib/features/offline-db';
	import type { PickerBook } from '$lib/shared/types';

	const demoBook: OfflineBook = {
		id: 'ub-demo-book',
		title: 'Северный тракт',
		description: 'История о зимней дороге, старых картах и голосах за окном.',
		coverUrl: '/logo.webp',
		blurhash: null,
		themeColor: null,
		status: 'ongoing'
	};

	const demoVolume: OfflineVolume = {
		id: 'ub-demo-volume',
		bookId: demoBook.id,
		volumeNumber: 2,
		sortOrder: 2,
		displayLabel: 'Том 2',
		badgeLabel: null,
		title: 'Эхо северных лесов',
		description:
			'Продолжение истории: зима, старый тракт и голоса, которые не стоит слушать в темноте.',
		coverUrl: '/logo.webp',
		blurhash: null,
		status: 'ongoing',
		published: true,
		likesCount: 128
	};

	const demoNextVolume: OfflineVolume = {
		...demoVolume,
		id: 'ub-demo-volume-next',
		volumeNumber: 3,
		sortOrder: 3,
		displayLabel: 'Том 3',
		title: 'Тишина за рекой',
		description: 'Заключительный том: то, что осталось за порогом.',
		likesCount: 64
	};

	const demoChapters: OfflineChapter[] = [
		{
			id: 'ub-demo-ch-1',
			volumeId: demoVolume.id,
			chapterNumber: 1,
			parentChapterId: null,
			partOrder: null,
			title: 'Пролог. Дорога в снегу',
			audioUrl: '',
			durationSeconds: 1532,
			audioSizeBytes: null,
			telegramPostUrl: null,
			likesCount: 12
		},
		{
			id: 'ub-demo-ch-2',
			volumeId: demoVolume.id,
			chapterNumber: 2,
			parentChapterId: null,
			partOrder: null,
			title: 'Огни на том берегу',
			audioUrl: '',
			durationSeconds: 1418,
			audioSizeBytes: null,
			telegramPostUrl: null,
			likesCount: 21
		},
		{
			id: 'ub-demo-ch-3',
			volumeId: demoVolume.id,
			chapterNumber: 3,
			parentChapterId: null,
			partOrder: null,
			title: 'Тишина за поворотом',
			audioUrl: '',
			durationSeconds: 1264,
			audioSizeBytes: null,
			telegramPostUrl: null,
			likesCount: 9
		}
	];

	const demoIllustrations: OfflineIllustration[] = [
		{
			id: 'ub-demo-ill-1',
			volumeId: demoVolume.id,
			imageUrl: '/logo.webp',
			blurhash: null,
			caption: 'Старая карта тракта',
			sortOrder: 1
		},
		{
			id: 'ub-demo-ill-2',
			volumeId: demoVolume.id,
			imageUrl: '/logo.webp',
			blurhash: null,
			caption: 'Огни на том берегу',
			sortOrder: 2
		}
	];

	const demoChapterOptions = demoChapters.map((chapter) => ({
		id: chapter.id,
		chapterNumber: chapter.chapterNumber,
		title: chapter.title,
		durationSeconds: chapter.durationSeconds,
		parentChapterId: chapter.parentChapterId ?? null
	}));

	const demoPickerLibrary: PickerBook[] = [
		{
			id: demoBook.id,
			title: demoBook.title,
			coverUrl: '/logo.webp',
			volumes: [
				{
					id: demoVolume.id,
					title: demoVolume.title,
					volumeNumber: demoVolume.volumeNumber,
					displayLabel: demoVolume.displayLabel ?? null,
					badgeLabel: null,
					coverUrl: '/logo.webp',
					chapters: demoChapters.map((chapter) => ({
						id: chapter.id,
						title: chapter.title,
						chapterNumber: chapter.chapterNumber,
						durationSeconds: chapter.durationSeconds,
						versions: [],
						published: true
					}))
				}
			]
		}
	];

	const demoBookmarkTarget = {
		title: demoChapters[0].title,
		subtitle: `${demoBook.title} · ${demoVolume.title}`,
		audioUrl: null,
		durationSeconds: demoChapters[0].durationSeconds,
		initialStart: 125,
		initialEnd: 190,
		initialNote: 'Перечитать перед сном'
	};

	// Гостевой диалог читает глобальный стор без prop open. Заполняем его до первого рендера,
	// чтобы диалог смонтировался в общем порядке (модалка BaseModal идёт последней и остаётся
	// верхним focus/dismiss-слоем — тогда превью-кадры не перехватывают фокус и клики).
	if (browser) {
		void guestAdoption.ask({
			userId: 'ub-demo-user',
			accountName: 'Демо-аккаунт',
			counts: { progress: 3, bookmarks: 2, volumeLikes: 1, chapterLikes: 4 }
		});
	}

	$effect(() => {
		return () => {
			if (guestAdoption.request?.userId === 'ub-demo-user') guestAdoption.cancel();
		};
	});

	// BaseModal монтируется последним (после первого кадра): его FocusScope/DismissibleLayer
	// с modal={false} становится верхним и не перехватывает фокус и клики у остальных кадров.
	let baseModalReady = $state(false);
	let readyFrame = 0;
	let readyFrame2 = 0;
	onMount(() => {
		readyFrame = requestAnimationFrame(() => {
			readyFrame2 = requestAnimationFrame(() => {
				baseModalReady = true;
			});
		});
		return () => {
			cancelAnimationFrame(readyFrame);
			cancelAnimationFrame(readyFrame2);
		};
	});
</script>

<BoardSection
	id="level-modals"
	index="06"
	title="modals — галерея диалогов"
	subtitle="Реальные самостоятельные modal/dialog-компоненты проекта в открытом состоянии. Каждый смонтирован в собственном кадре холста; данные для показа — демонстрационные."
>
	<p class="ub-small modals-note">
		Порталы диалогов перенаправлены из <code>document.body</code> в кадр через
		<code>BitsConfig.defaultPortalTo</code>, а <code>BaseModal</code>, <code>ConfirmModal</code> и
		<code>SupportCardModal</code> дополнительно получают <code>modal={false}</code>. Кнопки закрытия
		реальные: закрытый диалог исчезает до перезагрузки страницы. Встроенные диалоги-контролы
		(MediaLibraryBrowser, SleepTimer, DateTimePicker) не являются отдельными modal-компонентами.
	</p>

	<div class="modals-grid">
		<Specimen file="src/lib/features/auth/ui/GuestAuthModal.svelte" provenance="real">
			<LiveModalFrame id="guest-auth" size="compact">
				<GuestAuthModal open={true} onClose={() => {}} />
			</LiveModalFrame>
		</Specimen>

		<Specimen file="src/lib/features/auth/ui/GuestDataAdoptionModal.svelte" provenance="real">
			<LiveModalFrame id="guest-adoption" size="default">
				<GuestDataAdoptionModal />
			</LiveModalFrame>
		</Specimen>

		<Specimen file="src/lib/features/bookmarks/ui/BookmarkEditorModal.svelte" provenance="real">
			<LiveModalFrame id="bookmark-editor" size="tall">
				<BookmarkEditorModal
					open={true}
					mode="create"
					target={demoBookmarkTarget}
					onSave={() => {}}
					onClose={() => {}}
				/>
			</LiveModalFrame>
		</Specimen>

		<Specimen file="src/lib/features/share/ui/ShareModal.svelte" provenance="real">
			<LiveModalFrame id="share" size="default">
				<ShareModal
					open={true}
					book={demoBook}
					volume={demoVolume}
					chapters={demoChapters}
					currentChapterId={demoChapters[1].id}
					currentTime={754}
				/>
			</LiveModalFrame>
		</Specimen>

		<Specimen file="src/lib/features/moments/ui/MomentSubmissionModal.svelte" provenance="real">
			<LiveModalFrame id="moment-submission" size="default">
				<MomentSubmissionModal
					open={true}
					chapterId={demoChapters[0].id}
					volumeId={demoVolume.id}
					versionId="default"
					initialSeconds={125}
					chapters={demoChapters}
					illustrations={demoIllustrations}
				/>
			</LiveModalFrame>
		</Specimen>

		<Specimen
			file="src/lib/features/broadcasts/ui/BroadcastChapterPickerDialog.svelte"
			provenance="real"
		>
			<LiveModalFrame id="broadcast-chapter-picker" size="xl">
				<BroadcastChapterPickerDialog
					open={true}
					library={demoPickerLibrary}
					remaining={6}
					mode="add"
					initialSelectedIds={[demoChapters[0].id]}
					disabledChapterIds={[demoChapters[1].id]}
					chapterProgressById={{ [demoChapters[1].id]: 0.45 }}
					currentChapterId={demoChapters[2].id}
					onAdd={() => {}}
				/>
			</LiveModalFrame>
		</Specimen>

		<Specimen file="src/lib/features/volume/ui/VolumeCompletionModal.svelte" provenance="real">
			<LiveModalFrame id="volume-completion" size="tall">
				<VolumeCompletionModal
					open={true}
					currentVolume={demoVolume}
					nextVolume={demoNextVolume}
					onPlayNextVolume={() => {}}
				/>
			</LiveModalFrame>
		</Specimen>

		<Specimen file="src/lib/features/support/ui/BoostySupportModal.svelte" provenance="real">
			<LiveModalFrame id="boosty-support" size="default">
				<BoostySupportModal open={true} />
			</LiveModalFrame>
		</Specimen>

		<Specimen file="src/lib/features/support/ui/SupportCardModal.svelte" provenance="real">
			<LiveModalFrame id="support-card" size="default">
				<SupportCardModal
					open={true}
					modal={false}
					title="Поддержать проект"
					qrValue="https://hedgehog.example/support"
					copyValue="UQDEMO000000000000000000000000000000000000000000"
					centerLogo="gram"
					coins={['ton', 'usdt']}
					hint="Демонстрационные реквизиты для превью карточки."
				/>
			</LiveModalFrame>
		</Specimen>

		<Specimen
			file="src/lib/features/admin/ui/broadcasts/TelegramStickerImportDialog.svelte"
			provenance="real"
		>
			<LiveModalFrame id="telegram-sticker-import" size="default">
				<TelegramStickerImportDialog
					open={true}
					initialUrl="https://t.me/addstickers/hedgehog_demo"
				/>
			</LiveModalFrame>
		</Specimen>

		<Specimen file="src/lib/features/admin/ui/content/BookDialog.svelte" provenance="real">
			<LiveModalFrame id="book-dialog" size="tall">
				<BookDialog onClose={() => {}} onSaved={() => {}} />
			</LiveModalFrame>
		</Specimen>

		<Specimen file="src/lib/features/admin/ui/content/ChapterDialog.svelte" provenance="real">
			<LiveModalFrame id="chapter-dialog" size="xl">
				<ChapterDialog
					bookId={demoBook.id}
					bookTitle={demoBook.title}
					volumeId={demoVolume.id}
					volumeLabel={demoVolume.displayLabel ?? ''}
					volumeName={demoVolume.title}
					volumeTitle={demoVolume.title}
					tracks={[]}
					audioVersions={[]}
					chapters={demoChapterOptions}
					onClose={() => {}}
					onSaved={() => {}}
					onToast={() => {}}
				/>
			</LiveModalFrame>
		</Specimen>

		<Specimen file="src/lib/features/admin/ui/content/DriveImportDialog.svelte" provenance="real">
			<LiveModalFrame id="drive-import" size="giant">
				<DriveImportDialog
					volumeId={demoVolume.id}
					volumeTitle={demoVolume.title}
					existingChapters={[
						{
							id: demoChapters[0].id,
							chapterNumber: demoChapters[0].chapterNumber,
							title: demoChapters[0].title
						}
					]}
					audioMaxBytes={500 * 1024 * 1024}
					onClose={() => {}}
					onImported={() => {}}
					onToast={() => {}}
				/>
			</LiveModalFrame>
		</Specimen>

		<Specimen file="src/lib/features/admin/ui/content/IllustrationDialog.svelte" provenance="real">
			<LiveModalFrame id="illustration-dialog" size="tall">
				<IllustrationDialog
					volumeId={demoVolume.id}
					nextSortOrder={3}
					chapters={demoChapterOptions}
					timings={[{ chapterId: demoChapters[0].id, showAtSeconds: 320 }]}
					onClose={() => {}}
					onSaved={() => {}}
					onToast={() => {}}
				/>
			</LiveModalFrame>
		</Specimen>

		<Specimen file="src/lib/features/admin/ui/content/VolumeCreateDialog.svelte" provenance="real">
			<LiveModalFrame id="volume-create" size="xl">
				<VolumeCreateDialog
					bookId={demoBook.id}
					bookTitle={demoBook.title}
					onClose={() => {}}
					onSaved={() => {}}
				/>
			</LiveModalFrame>
		</Specimen>

		<Specimen file="src/lib/features/admin/ui/content/MediaLightbox.svelte" provenance="real">
			<LiveModalFrame id="media-lightbox" size="wide">
				<MediaLightbox open={true} src="/logo.webp" title="Просмотр изображения" kind="image" />
			</LiveModalFrame>
		</Specimen>

		<Specimen
			file="src/lib/features/admin/ui/content/R2FilePicker.svelte"
			note="MediaLibraryBrowser без admin-сессии: /api/admin/r2/files → 404"
			provenance="real"
		>
			<LiveModalFrame id="r2-file-picker" size="wide">
				<R2FilePicker open={true} type="image" onSelect={() => {}} />
			</LiveModalFrame>
		</Specimen>

		<Specimen file="src/lib/shared/ui/overlay/ConfirmModal.svelte" provenance="real">
			<LiveModalFrame id="confirm-modal" size="compact">
				<ConfirmModal
					open={true}
					modal={false}
					title="Удалить закладку?"
					description="Закладка будет удалена с этого устройства. Отменить действие не получится."
					confirmLabel="Удалить"
					destructive={true}
					onConfirm={() => {}}
					onCancel={() => {}}
				/>
			</LiveModalFrame>
		</Specimen>

		{#if baseModalReady}
			<Specimen file="src/lib/shared/ui/overlay/BaseModal.svelte" provenance="real">
				<LiveModalFrame id="base-modal" size="default">
					<BaseModal
						open={true}
						modal={false}
						title="Параметры главы"
						description="Заголовок, описание и действия диалога — слоты BaseModal."
					>
						<div class="base-modal-demo">
							<p>Содержимое диалога передаётся сниппетом.</p>
							<p class="ub-small">
								Футер, шапка и тело — реальные слоты BaseModal, без копии вёрстки.
							</p>
						</div>
						{#snippet footer()}
							<Button variant="outline">Отмена</Button>
							<Button>Сохранить</Button>
						{/snippet}
					</BaseModal>
				</LiveModalFrame>
			</Specimen>
		{/if}
	</div>
</BoardSection>

<style>
	/*
		bits-ui BodyScrollLock для modal=true диалогов ставит body { pointer-events: none }.
		На доске это отключило бы весь холст, поэтому возвращаем интерактивность корню
		доски (`.ub-root`), не меняя поведение самих диалогов.
	*/
	:global(.ub-root) {
		pointer-events: auto;
	}

	.modals-note {
		max-width: 110ch;
	}
	.modals-note code {
		font-family: var(--ub-mono);
		font-size: 11px;
		color: var(--foreground);
	}
	.modals-grid {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: 56px 40px;
		max-width: 2240px;
	}
	.base-modal-demo {
		display: flex;
		flex-direction: column;
		gap: 8px;
		font-size: 14px;
	}
</style>
