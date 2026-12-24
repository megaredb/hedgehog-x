<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import type {
		BroadcastGif,
		BroadcastGifPack,
		BroadcastSticker,
		BroadcastStickerPack,
		TelegramStickerPackPreview
	} from '$lib/entities/broadcast';
	import {
		AssetDeleteConfirm,
		AssetPackEmptyState,
		AssetPackSidebar,
		AssetsPageHeader,
		AssetsSectionTabs,
		AssetsStatusMessages,
		GifPackPanel,
		ReactionEmojisCard,
		StickerPackPanel,
		StickerTelegramPanel,
		TelegramStickerImportPreview,
		assetTabs,
		gifPackRows,
		stickerPackRows,
		type AssetDeleteTarget
	} from '$lib/features/admin/ui/broadcasts/broadcast-asset-parts';

	const noop = () => {};
	const demoAddEmoji = async () => true;

	// Demo props only: fixtures below stand in for API responses. The board
	// specimens do not call the network.
	const demoReactionEmojis = ['🔥', '👌', '🤣', '🤯', '🤝', '❤️', '👍', '😁', '😂', '😍'];

	function demoSticker(
		packId: string,
		id: string,
		mediaType: BroadcastSticker['mediaType'],
		emoji: string | null,
		overrides: Partial<BroadcastSticker> = {}
	): BroadcastSticker {
		return {
			id,
			packId,
			mediaUrl:
				mediaType === 'tgs'
					? '/sticker-demo.tgs'
					: mediaType === 'webm'
						? '/video/overlord.webm'
						: '/img/overlord.webp',
			mediaType,
			emoji,
			isActive: true,
			sortOrder: 0,
			sourceRemovedAt: null,
			...overrides
		};
	}

	const demoStickerPack: BroadcastStickerPack = {
		id: 'w27-sticker-pack-1',
		title: 'Хеджхог: ручной набор',
		coverStickerId: 'w27-sticker-1',
		isActive: true,
		sortOrder: 1,
		source: 'manual',
		telegramSetName: null,
		telegramStickerType: null,
		importState: 'ready',
		importTotal: 0,
		importDone: 0,
		importError: null,
		lastSyncedAt: null,
		stickers: [
			demoSticker('w27-sticker-pack-1', 'w27-sticker-1', 'webp', '🦔'),
			demoSticker('w27-sticker-pack-1', 'w27-sticker-2', 'tgs', '🔥'),
			demoSticker('w27-sticker-pack-1', 'w27-sticker-3', 'webm', '😂', {
				isActive: false
			}),
			demoSticker('w27-sticker-pack-1', 'w27-sticker-4', 'webp', null, {
				sourceRemovedAt: '2026-12-20T10:00:00Z'
			})
		]
	};

	const demoTelegramReadyPack: BroadcastStickerPack = {
		id: 'w27-sticker-pack-2',
		title: 'Hedgehog TG',
		coverStickerId: null,
		isActive: true,
		sortOrder: 2,
		source: 'telegram',
		telegramSetName: 'hedgehog_demo',
		telegramStickerType: 'regular',
		importState: 'ready',
		importTotal: 12,
		importDone: 12,
		importError: null,
		lastSyncedAt: '2026-12-24T12:00:00Z',
		stickers: [
			demoSticker('w27-sticker-pack-2', 'w27-tg-sticker-1', 'webp', '🦔'),
			demoSticker('w27-sticker-pack-2', 'w27-tg-sticker-2', 'webm', '🎬')
		]
	};

	const demoTelegramImportingPack: BroadcastStickerPack = {
		...demoTelegramReadyPack,
		id: 'w27-sticker-pack-3',
		title: 'Hedgehog: импорт',
		importState: 'importing',
		importTotal: 12,
		importDone: 7,
		stickers: []
	};

	const demoTelegramFailedPack: BroadcastStickerPack = {
		...demoTelegramReadyPack,
		id: 'w27-sticker-pack-4',
		title: 'Hedgehog: ошибка',
		isActive: false,
		importState: 'failed',
		importTotal: 12,
		importDone: 4,
		importError: 'Не удалось получить стикеры из Telegram. Попробуйте позже.',
		stickers: []
	};

	const demoStickerPacks = [
		demoStickerPack,
		demoTelegramReadyPack,
		demoTelegramImportingPack,
		demoTelegramFailedPack
	];

	function demoGif(
		packId: string,
		id: string,
		title: string,
		mediaUrl: string,
		isActive = true
	): BroadcastGif {
		return { id, packId, title, mediaUrl, isActive, sortOrder: 0 };
	}

	const demoGifPack: BroadcastGifPack = {
		id: 'w27-gif-pack-1',
		title: 'Реакции в движении',
		coverGifId: 'w27-gif-2',
		isActive: true,
		sortOrder: 1,
		gifs: [
			demoGif('w27-gif-pack-1', 'w27-gif-1', 'Фейерверк', '/video/overlord.webm'),
			demoGif('w27-gif-pack-1', 'w27-gif-2', 'Кот в шляпе', '/video/mushoku_tensei.webm'),
			demoGif('w27-gif-pack-1', 'w27-gif-3', 'Танцующий ёж', '/video/overlord.webm', false)
		]
	};

	const demoEmptyGifPack: BroadcastGifPack = {
		id: 'w27-gif-pack-2',
		title: 'Пустой GIF-набор',
		coverGifId: null,
		isActive: false,
		sortOrder: 2,
		gifs: []
	};

	const demoGifPacks = [demoGifPack, demoEmptyGifPack];
	const stickerRows = stickerPackRows(demoStickerPacks);
	const gifRows = gifPackRows(demoGifPacks);
	const demoTabs = assetTabs({
		reactionEmojis: demoReactionEmojis,
		stickerPacks: demoStickerPacks,
		gifPacks: demoGifPacks
	});
	const demoDeleteTarget: AssetDeleteTarget = {
		kind: 'stickerPack',
		id: 'w27-sticker-pack-2',
		title: 'Hedgehog TG'
	};

	const demoPreviewFormats = { webp: 4, tgs: 1, webm: 1 };
	const demoNewPreview: TelegramStickerPackPreview = {
		name: 'hedgehog_demo',
		title: 'Хеджхог: демо-набор',
		stickerType: 'regular',
		count: 6,
		formats: demoPreviewFormats,
		approxBytes: 1_540_000,
		existingPackId: null,
		existingPackTitle: null
	};
	const demoExistingPreview: TelegramStickerPackPreview = {
		...demoNewPreview,
		name: 'hedgehog_old',
		title: 'Старый набор',
		existingPackId: 'w27-sticker-pack-2',
		existingPackTitle: 'Hedgehog TG'
	};
</script>

<Specimen
	file="src/lib/features/admin/ui/broadcasts/broadcast-asset-parts/AssetsPageHeader.svelte"
	provenance="real"
	note="w27 admin-broadcast-assets: AssetsPageHeader, AssetsSectionTabs, AssetsStatusMessages, AssetDeleteConfirm. demo-props: mock-счётчики, mock-статусы и mock-цель удаления; обработчики no-op, сеть не вызывается."
>
	<StateCell state="страница · шапка, вкладки и статусы" provenance="real">
		<div class="w-[1100px] max-w-full space-y-3">
			<AssetsPageHeader />
			<AssetsSectionTabs active="stickers" tabs={demoTabs} onselect={noop} />
			<AssetsStatusMessages error="Не удалось сохранить" ok="Набор переименован" />
		</div>
	</StateCell>
	<StateCell state="подтверждение удаления · набор стикеров" provenance="real">
		<div class="w-[1100px] max-w-full">
			<AssetDeleteConfirm target={demoDeleteTarget} busy={false} onconfirm={noop} oncancel={noop} />
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/broadcasts/broadcast-asset-parts/ReactionEmojisCard.svelte"
	provenance="real"
	note="w27 admin-broadcast-assets: ReactionEmojisCard + ReactionEmojiChip. demo-props: mock-эмодзи; onadd возвращает true без сети, onremove no-op."
>
	<StateCell state="эмодзи · список и добавление" provenance="real">
		<div class="w-[720px] max-w-full">
			<ReactionEmojisCard
				emojis={demoReactionEmojis}
				busy={false}
				onadd={demoAddEmoji}
				onremove={noop}
			/>
		</div>
	</StateCell>
	<StateCell state="занято · контролы недоступны" provenance="real">
		<div class="w-[720px] max-w-full">
			<ReactionEmojisCard
				emojis={demoReactionEmojis.slice(0, 7)}
				busy={true}
				onadd={demoAddEmoji}
				onremove={noop}
			/>
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/broadcasts/broadcast-asset-parts/AssetPackSidebar.svelte"
	provenance="real"
	note="w27 admin-broadcast-assets: AssetPackSidebar для стикеров и GIF плюс AssetPackEmptyState. demo-props: mock-ряды из stickerPackRows/gifPackRows, включая Telegram-состояния; onselect/onsubmit/ontelegramimport no-op."
>
	<StateCell state="стикеры · Telegram-состояния и выбранный набор" provenance="real">
		<div class="w-[300px]">
			<AssetPackSidebar
				kind="sticker"
				heading="Наборы стикеров"
				packs={stickerRows}
				activePackId="w27-sticker-pack-2"
				busy={false}
				emptyText="Наборов пока нет."
				createAction="createPack"
				createInputId="w27-new-sticker-pack"
				createLabel="Новый набор стикеров"
				createPlaceholder="Название"
				createInputAriaLabel="Название нового набора стикеров"
				createButtonAriaLabel="Создать набор стикеров"
				onselect={noop}
				onsubmit={noop}
				telegramImportLabel="Импортировать из Telegram"
				ontelegramimport={noop}
			/>
		</div>
	</StateCell>
	<StateCell state="GIF · наборы, пустой список и empty state" provenance="real">
		<div class="flex flex-wrap items-start gap-3">
			<div class="w-[300px]">
				<AssetPackSidebar
					kind="gif"
					heading="GIF-наборы"
					packs={gifRows}
					activePackId="w27-gif-pack-1"
					busy={false}
					emptyText="GIF-наборов пока нет."
					createAction="createGifPack"
					createInputId="w27-new-gif-pack"
					createLabel="Новый GIF-набор"
					createPlaceholder="Название"
					createInputAriaLabel="Название нового набора GIF"
					createButtonAriaLabel="Создать набор GIF"
					onselect={noop}
					onsubmit={noop}
				/>
			</div>
			<div class="w-[300px]">
				<AssetPackSidebar
					kind="gif"
					heading="GIF-наборы"
					packs={[]}
					activePackId={null}
					busy={false}
					emptyText="GIF-наборов пока нет."
					createAction="createGifPack"
					createInputId="w27-new-gif-pack-empty"
					createLabel="Новый GIF-набор"
					createPlaceholder="Название"
					createInputAriaLabel="Название нового набора GIF"
					createButtonAriaLabel="Создать набор GIF"
					onselect={noop}
					onsubmit={noop}
				/>
			</div>
			<div class="w-[320px]">
				<AssetPackEmptyState text="Создайте первый GIF-набор слева." />
			</div>
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/broadcasts/broadcast-asset-parts/StickerPackPanel.svelte"
	provenance="real"
	note="w27 admin-broadcast-assets: StickerPackPanel (AssetPackHeader, AssetPackRenameForm, AssetUploadPrompt, AssetDragRegion, StickerCard) и StickerTelegramPanel. demo-props: mock-наборы со стикерами (скрыт/нет в TG), Telegram-готов, импорт 7 из 12 и ошибка; обработчики no-op, сеть не вызывается."
>
	<StateCell state="набор · Telegram синхронизирован" provenance="real">
		<div class="w-[1000px] max-w-full">
			<StickerPackPanel
				pack={demoTelegramReadyPack}
				title={demoTelegramReadyPack.title}
				busy={false}
				onrename={noop}
				ontoggle={noop}
				ondelete={noop}
				onresumeimport={noop}
				ontelegramimport={noop}
				onpick={noop}
				onfiles={noop}
				onsetcover={noop}
				ontoggleitem={noop}
				ondeleteitem={noop}
			/>
		</div>
	</StateCell>
	<StateCell state="набор · скрытый стикер и исчезнувший из Telegram" provenance="real">
		<div class="w-[1000px] max-w-full">
			<StickerPackPanel
				pack={demoStickerPack}
				title={demoStickerPack.title}
				busy={false}
				onrename={noop}
				ontoggle={noop}
				ondelete={noop}
				onresumeimport={noop}
				ontelegramimport={noop}
				onpick={noop}
				onfiles={noop}
				onsetcover={noop}
				ontoggleitem={noop}
				ondeleteitem={noop}
			/>
		</div>
	</StateCell>
	<StateCell state="Telegram · импорт 7 из 12 и ошибка" provenance="real">
		<div class="w-[700px] max-w-full space-y-3">
			<StickerTelegramPanel
				pack={demoTelegramImportingPack}
				busy={false}
				onresume={noop}
				onopen={noop}
			/>
			<StickerTelegramPanel
				pack={demoTelegramFailedPack}
				busy={false}
				onresume={noop}
				onopen={noop}
			/>
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/broadcasts/broadcast-asset-parts/GifPackPanel.svelte"
	provenance="real"
	note="w27 admin-broadcast-assets: GifPackPanel и GifCard. demo-props: mock GIF-набор с выбранной иконкой и скрытым GIF, второй пустой; обработчики no-op, видео из static."
>
	<StateCell state="GIF-набор · активен, выбранная иконка" provenance="real">
		<div class="w-[1000px] max-w-full">
			<GifPackPanel
				pack={demoGifPack}
				title={demoGifPack.title}
				busy={false}
				onrename={noop}
				ontoggle={noop}
				ondelete={noop}
				onpick={noop}
				onfiles={noop}
				onsetcover={noop}
				ontoggleitem={noop}
				ondeleteitem={noop}
			/>
		</div>
	</StateCell>
	<StateCell state="GIF-набор · пусто и скрыт" provenance="real">
		<div class="w-[1000px] max-w-full">
			<GifPackPanel
				pack={demoEmptyGifPack}
				title={demoEmptyGifPack.title}
				busy={false}
				onrename={noop}
				ontoggle={noop}
				ondelete={noop}
				onpick={noop}
				onfiles={noop}
				onsetcover={noop}
				ontoggleitem={noop}
				ondeleteitem={noop}
			/>
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/broadcasts/broadcast-asset-parts/TelegramStickerImportPreview.svelte"
	provenance="real"
	note="w27 admin-broadcast-assets: TelegramStickerImportPreview. demo-props: mock-превью нового и существующего набора (форматы, размер), запросов нет."
>
	<StateCell state="превью · новый набор" provenance="real">
		<div class="w-[560px] max-w-full">
			<TelegramStickerImportPreview preview={demoNewPreview} />
		</div>
	</StateCell>
	<StateCell state="превью · существующий набор" provenance="real">
		<div class="w-[560px] max-w-full">
			<TelegramStickerImportPreview preview={demoExistingPreview} />
		</div>
	</StateCell>
</Specimen>
