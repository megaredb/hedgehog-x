<script lang="ts">
	import BoardSection from '../parts/BoardSection.svelte';
	import Specimen from '../parts/Specimen.svelte';
	import StateCell from '../parts/StateCell.svelte';
	import LiveModalFrame from './modal-parts/LiveModalFrame.svelte';
	import CoverDropzoneLab from './dnd-parts/CoverDropzoneLab.svelte';
	import PlaylistEditorLab from './dnd-parts/PlaylistEditorLab.svelte';
	import ProgramPanelLab from './dnd-parts/ProgramPanelLab.svelte';
	import LightboxLab from './dnd-parts/LightboxLab.svelte';
	import CoverDropzone from '$lib/features/broadcasts/ui/CoverDropzone.svelte';
	import BroadcastStickerMedia from '$lib/features/broadcasts/ui/BroadcastStickerMedia.svelte';
	import HomeMediaPositionEditor from '$lib/features/admin/ui/content/HomeMediaPositionEditor.svelte';
</script>

<BoardSection
	id="level-dnd"
	index="13"
	title="drag & drop — механики и состояния"
	subtitle="Реальные DnD-виджеты проекта: HTML5 drag&drop (обложка, плейлист, программа эфира), Pointer Events (кадрирование медиа, touch-перестановка, pan/pinch в лайтбоксе) и file drop. Образцы живые — их можно тянуть, но данные демонстрационные: загрузок в R2 и API-запросов нет."
>
	<p class="ub-small dnd-note">
		Каждая ячейка — настоящий production-компонент без копии разметки. <code>real</code> — состояние
		из реального пропса/внутренней логики, <code>forced</code> — реальное внутреннее состояние, но
		вызванное синтетическим событием из board-хелпера (пользователь получает его тем же
		перетаскиванием файла). Демо-данные лежат в <code>dnd-parts/dnd-fixtures.ts</code> по
		фактическим типам
		<code>PickerBook</code>, <code>BroadcastPlaylistRow</code>, <code>BroadcastPlaylistItem</code>.
	</p>

	<div class="dnd-context">
		<p class="dnd-context-title">
			DnD, которым нужен route/admin-контекст — не монтируется на доске
		</p>
		<ul>
			<li>
				<code>features/admin/ui/broadcasts/AdminBroadcastAssetsPage.svelte</code> — file drag&drop
				стикеров и GIF-паков (счётчик глубины <code>dragenter/dragleave</code>, overlay «отпустите
				файл»,
				<code>handleFileDrop</code>) и живые превью <code>BroadcastStickerMedia</code>. Требует
				<code>AdminBroadcastAssetsPageData</code> и admin-API загрузки; изолированно не монтируется.
			</li>
			<li>
				<code>widgets/media-library-browser/MediaLibraryBrowser.svelte</code> — дропзона загрузки в
				библиотеку (<code>dragActive</code>, <code>handleDrop</code>). Данные идут из
				<code>/api/admin/r2/files</code> (без admin-сессии — 404); живой пример 404-состояния — R2FilePicker
				в галерее модалок.
			</li>
			<li>
				<code>features/admin/ui/content/AdminContentPage.svelte</code> — перестановка книг и
				иллюстраций через HTML5 DnD, file drop новых иллюстраций, drag временных меток. Страничные
				данные и мутации <code>use:enhance</code> требуют полного route-контекста админки.
			</li>
			<li>
				<code>features/admin/ui/site/AdminSitePage.svelte</code> — reorder ссылок/преимуществ,
				блоков «О сайте», людей и переводчиков. Тоже page-level: данные приходят только из
				<code>+page.server.ts</code> админки.
			</li>
		</ul>
	</div>

	<Specimen
		file="src/lib/features/broadcasts/ui/CoverDropzone.svelte"
		provenance="real"
		note="empty/existing — реальные пропсы; dragover/file/error — внутренние состояния компонента, вызванные board-хелпером"
	>
		<div class="ub-state-grid dnd-grid">
			<StateCell state="empty" provenance="real">
				<div class="dnd-cell dnd-cell--cover"><CoverDropzone /></div>
			</StateCell>
			<StateCell state="existing-cover" provenance="real">
				<div class="dnd-cell dnd-cell--cover">
					<CoverDropzone existingUrl="/img/overlord.webp" />
				</div>
			</StateCell>
			<StateCell state="dragover" provenance="forced">
				<div class="dnd-cell dnd-cell--cover"><CoverDropzoneLab mode="dragover" /></div>
			</StateCell>
			<StateCell state="file-selected" provenance="forced">
				<div class="dnd-cell dnd-cell--cover"><CoverDropzoneLab mode="file" /></div>
			</StateCell>
			<StateCell state="error-type" provenance="forced">
				<div class="dnd-cell dnd-cell--cover"><CoverDropzoneLab mode="error-type" /></div>
			</StateCell>
			<StateCell state="error-size" provenance="forced">
				<div class="dnd-cell dnd-cell--cover">
					<CoverDropzoneLab mode="error-size" maxBytes={1024 * 1024} />
				</div>
			</StateCell>
		</div>
	</Specimen>

	<Specimen
		file="src/lib/widgets/broadcast-playlist-editor/BroadcastPlaylistEditor.svelte"
		provenance="real"
		note="filled / empty / unavailable: демо-библиотека и строки; onChange обновляет локальный state; drag за ручку или ↑↓; «Добавить главы» открывает настоящий BroadcastChapterPickerDialog"
	>
		<div class="ub-state-grid dnd-grid">
			<StateCell state="filled · reorder" provenance="real">
				<div class="dnd-cell dnd-cell--playlist"><PlaylistEditorLab variant="filled" /></div>
			</StateCell>
			<StateCell state="empty" provenance="real">
				<div class="dnd-cell dnd-cell--playlist"><PlaylistEditorLab variant="empty" /></div>
			</StateCell>
			<StateCell state="unavailable" provenance="real">
				<div class="dnd-cell dnd-cell--playlist"><PlaylistEditorLab variant="unavailable" /></div>
			</StateCell>
		</div>
	</Specimen>

	<Specimen
		file="src/lib/features/admin/ui/content/HomeMediaPositionEditor.svelte"
		provenance="real"
		note="filled — реальные image/video из static; pointer-drag по кадру меняет object-position и X/Y; пусто — плейсхолдеры «загрузите…»; portrait/landscape — внутренние кнопки компонента"
	>
		<div class="ub-state-grid dnd-grid">
			<StateCell state="media · pointer drag" provenance="real">
				<div class="dnd-cell dnd-cell--media" data-ub-no-pan>
					<HomeMediaPositionEditor
						imageUrl="/img/overlord.webp"
						videoUrl="/video/mushoku_tensei.webm"
						imagePortraitX={64}
						imagePortraitY={38}
						imageLandscapeX={42}
						imageLandscapeY={58}
						videoPortraitX={36}
						videoPortraitY={62}
						videoLandscapeX={58}
						videoLandscapeY={44}
					/>
				</div>
			</StateCell>
			<StateCell state="empty" provenance="real">
				<div class="dnd-cell dnd-cell--media" data-ub-no-pan>
					<HomeMediaPositionEditor imageUrl={null} videoUrl={null} />
				</div>
			</StateCell>
		</div>
	</Specimen>

	<Specimen
		file="src/lib/widgets/broadcast-program-panel/BroadcastProgramPanel.svelte"
		provenance="real"
		note="один экземпляр с board-переключателем: host live (canEdit + canSwitch + library + onReorder/onAdd/onRemove) и listener replay (прогресс прослушанных глав); drag за ручку: мышь — HTML5 DnD, touch — Pointer Events; ↑↓ тоже живые"
	>
		<StateCell state="host-edit / listener-replay" provenance="real">
			<div class="dnd-cell dnd-cell--program"><ProgramPanelLab /></div>
		</StateCell>
	</Specimen>

	<Specimen
		file="src/lib/features/broadcasts/ui/BroadcastStickerMedia.svelte"
		provenance="real"
		note="webp/webm/tgs — реальные ассеты и три ветки BroadcastStickerMedia; у img draggable=false — стикер не должен запускать нативный drag"
	>
		<div class="ub-state-grid dnd-grid">
			<StateCell state="webp" provenance="real">
				<div class="dnd-sticker-cell">
					<BroadcastStickerMedia
						mediaUrl="/img/mushoku_tensei.webp"
						mediaType="webp"
						alt="Стикер · Mushoku Tensei"
						class="h-28 w-28 rounded-xl bg-muted/30 object-contain"
					/>
				</div>
			</StateCell>
			<StateCell state="webm" provenance="real">
				<div class="dnd-sticker-cell">
					<BroadcastStickerMedia
						mediaUrl="/video/mushoku_tensei.webm"
						mediaType="webm"
						alt="Стикер · видео"
						class="h-28 w-28 rounded-xl bg-muted/30 object-contain"
					/>
				</div>
			</StateCell>
			<StateCell state="tgs · gzip-Lottie" provenance="real">
				<div class="dnd-sticker-cell">
					<BroadcastStickerMedia
						mediaUrl="/sticker-demo.tgs"
						mediaType="tgs"
						alt="Стикер · TGS-анимация"
						class="h-28 w-28"
					/>
				</div>
			</StateCell>
		</div>
	</Specimen>

	<Specimen
		file="src/lib/shared/ui/lightbox/ImageLightbox.svelte"
		provenance="real"
		note="реальный лайтбокс в inline-кадре: портал перенаправлен в кадр через BitsConfig.defaultPortalTo (как в ModalGallery); «+»/колесо/двойной клик — zoom, при zoom>1 — pan мышью или touch-pan/pinch; Escape/крестик закрывают, кнопка возвращает"
	>
		<LiveModalFrame id="dnd-lightbox" size="wide">
			<LightboxLab />
		</LiveModalFrame>
	</Specimen>
</BoardSection>

<style>
	.dnd-note {
		max-width: 112ch;
		margin-top: -28px;
	}
	.dnd-note code {
		font-family: var(--ub-mono);
		font-size: 11px;
		color: var(--foreground);
	}
	.dnd-context {
		max-width: 1120px;
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 16px 18px;
		border: 1px dashed color-mix(in oklab, var(--foreground) 24%, transparent);
		border-radius: 14px;
		background: color-mix(in oklab, var(--muted) 18%, transparent);
	}
	.dnd-context-title {
		font: 700 11px/1.4 var(--ub-mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted-foreground);
	}
	.dnd-context ul {
		margin: 0;
		padding-left: 18px;
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 12.5px;
		line-height: 1.5;
	}
	.dnd-context code {
		font-family: var(--ub-mono);
		font-size: 11px;
		color: var(--foreground);
	}
	.dnd-grid {
		max-width: 1520px;
		align-items: flex-start;
	}
	.dnd-cell {
		min-width: 0;
	}
	.dnd-cell--cover {
		width: 360px;
	}
	.dnd-cell--playlist {
		width: 640px;
	}
	.dnd-cell--media {
		width: 520px;
	}
	.dnd-cell--program {
		width: 430px;
	}
	.dnd-sticker-cell {
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 12px;
		border: 1px solid var(--border);
		border-radius: 14px;
		background: color-mix(in oklab, var(--muted) 18%, transparent);
	}
</style>
