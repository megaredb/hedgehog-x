<script lang="ts">
	import {
		DEFAULT_AD_SCHEDULE,
		type AdPlacementConfig,
		type AdSettings,
		type CustomAdBanner
	} from '$lib/entities/ad';
	import type { ChatPinnedMessage } from '$lib/entities/chat';
	import {
		AdBannerMedia,
		AdCustomBanner,
		AdIframeSlot,
		AdRtbSlot,
		AdSlotView
	} from '$lib/widgets/ad-banner/ad-slot-parts';
	import ChatPinnedBanner from '$lib/features/chat/ui/ChatPinnedBanner.svelte';
	import {
		ChatPinnedMessageButton,
		ChatPinnedUnpinButton
	} from '$lib/features/chat/ui/chat-banner-parts';
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';

	// Demo props only: the components are real, the fixtures below replace page data / chat state.
	const DEMO_NOW = new Date('2026-01-15T12:00:05.000Z');

	function placement(overrides: Partial<AdPlacementConfig> = {}): AdPlacementConfig {
		return {
			enabled: true,
			provider: 'custom',
			yandexBlockId: '',
			iframeUrl: '',
			heightPx: 112,
			schedule: { ...DEFAULT_AD_SCHEDULE },
			...overrides
		};
	}

	const DEMO_BANNER: CustomAdBanner = {
		id: 'demo-banner-w30',
		enabled: true,
		placement: 'catalog_top',
		title: 'Аудиокниги без рекламы',
		description: 'Подписка открывает чат и трансляции, а также убирает рекламные блоки.',
		ctaLabel: 'К подписке',
		targetUrl: 'https://example.test/subscription',
		imageUrl: '/logo.webp',
		videoUrl: '',
		mediaType: 'image',
		accentColor: '#7c3aed',
		weight: 10
	};

	const DEMO_VIDEO_BANNER: CustomAdBanner = {
		...DEMO_BANNER,
		id: 'demo-video-banner-w30',
		title: 'Новая глава уже в эфире',
		description: '',
		ctaLabel: '',
		targetUrl: '/broadcasts',
		imageUrl: '',
		videoUrl: '/video/overlord.webm',
		mediaType: 'video',
		accentColor: ''
	};

	const BARE_BANNER: CustomAdBanner = {
		...DEMO_BANNER,
		id: 'demo-bare-banner-w30',
		title: 'Короткий заголовок',
		description: '',
		ctaLabel: '',
		targetUrl: '/subscription',
		imageUrl: '',
		accentColor: ''
	};

	const CUSTOM_SETTINGS: AdSettings = {
		adsEnabled: true,
		hideForSubscribers: true,
		placements: {
			catalog_top: placement(),
			book_below_volumes: placement(),
			volume_below_chapters: placement()
		},
		banners: [DEMO_BANNER]
	};

	const VIDEO_SETTINGS: AdSettings = { ...CUSTOM_SETTINGS, banners: [DEMO_VIDEO_BANNER] };

	const RTB_SETTINGS: AdSettings = {
		...CUSTOM_SETTINGS,
		banners: [],
		placements: {
			...CUSTOM_SETTINGS.placements,
			catalog_top: placement({ provider: 'yandex_rtb', yandexBlockId: 'R-A-123456-1' })
		}
	};

	const IFRAME_SETTINGS: AdSettings = {
		...CUSTOM_SETTINGS,
		banners: [],
		placements: {
			...CUSTOM_SETTINGS.placements,
			catalog_top: placement({
				provider: 'external_iframe',
				iframeUrl: 'about:blank',
				heightPx: 140
			})
		}
	};

	const GUEST_VIEWER = { subscriptionActive: false, isAdmin: false };
	const SUBSCRIBER_VIEWER = { subscriptionActive: true, isAdmin: false };

	const DEMO_PINNED: ChatPinnedMessage = {
		id: 'demo-pinned-message-w30',
		userId: 'demo-user-w30',
		name: 'Север',
		body: 'Следующая глава выйдет в пятницу в 19:00 — не пропустите.',
		createdAt: '2026-01-15T12:00:00.000Z'
	};

	const formatPinnedBy = (name: string) => 'Закреплено · ' + name;
</script>

<Specimen
	file="src/lib/widgets/ad-banner/ad-slot-parts/AdSlotView.svelte"
	provenance="real"
	note="w30 feature-misc: AdSlotView — презентационная часть AdSlot (видимость слота, выбор провайдера и баннера). demo-props (mock): settings/now/viewer подставлены, onBannerClick no-op"
>
	<div class="ub-state-grid">
		<StateCell state="custom · гость · внешний CTA" provenance="real">
			<div class="w-[640px] max-w-full">
				<AdSlotView
					placement="catalog_top"
					settings={CUSTOM_SETTINGS}
					viewer={GUEST_VIEWER}
					now={DEMO_NOW}
					onBannerClick={() => {}}
				/>
			</div>
		</StateCell>
		<StateCell state="custom · видео-медиа · относительный CTA" provenance="real">
			<div class="w-[640px] max-w-full">
				<AdSlotView
					placement="catalog_top"
					settings={VIDEO_SETTINGS}
					viewer={GUEST_VIEWER}
					now={DEMO_NOW}
					onBannerClick={() => {}}
				/>
			</div>
		</StateCell>
		<StateCell state="подписчик · слот скрыт" provenance="real">
			<div class="w-[640px] max-w-full">
				<AdSlotView
					placement="catalog_top"
					settings={CUSTOM_SETTINGS}
					viewer={SUBSCRIBER_VIEWER}
					now={DEMO_NOW}
					onBannerClick={() => {}}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/widgets/ad-banner/ad-slot-parts/AdSlotView.svelte"
	provenance="real"
	note="w30 feature-misc: AdSlotView — ветки yandex_rtb и external_iframe с делегированием в AdRtbSlot/AdIframeSlot. demo-props (mock): blockId R-A-123456-1, iframe about:blank (внешний контент не загружается), now фиксирован"
>
	<div class="ub-state-grid">
		<StateCell state="yandex_rtb · blockId R-A-123456-1" provenance="real">
			<div class="w-[640px] max-w-full">
				<AdSlotView
					placement="catalog_top"
					settings={RTB_SETTINGS}
					viewer={GUEST_VIEWER}
					now={DEMO_NOW}
					onBannerClick={() => {}}
				/>
			</div>
		</StateCell>
		<StateCell state="external_iframe · about:blank · 140px" provenance="real">
			<div class="w-[640px] max-w-full">
				<AdSlotView
					placement="catalog_top"
					settings={IFRAME_SETTINGS}
					viewer={GUEST_VIEWER}
					now={DEMO_NOW}
					onBannerClick={() => {}}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/widgets/ad-banner/ad-slot-parts/AdRtbSlot.svelte"
	provenance="real"
	note="w30 feature-misc: AdRtbSlot — шапка «Реклама» + контейнер id для Ya.Context.AdvManager. demo-props (mock): blockId R-A-123456-1, SDK не загружен, внутренний минимум 50px"
>
	<div class="ub-state-grid">
		<StateCell state="rtb · 112px · подсказка о подписке" provenance="real">
			<div class="w-[640px] max-w-full">
				<AdRtbSlot
					containerId="yandex_rtb_R-A-123456-1_catalog_top"
					heightPx={112}
					hideForSubscribers
				/>
			</div>
		</StateCell>
		<StateCell state="rtb · 60px → внутренний минимум 50px, без подсказки" provenance="real">
			<div class="w-[640px] max-w-full">
				<AdRtbSlot
					containerId="yandex_rtb_R-A-123456-1_volume_below_chapters"
					heightPx={60}
					hideForSubscribers={false}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/widgets/ad-banner/ad-slot-parts/AdIframeSlot.svelte"
	provenance="real"
	note="w30 feature-misc: AdIframeSlot — шапка «Реклама» + sandboxed iframe объявления. demo-props (mock): iframeUrl about:blank, высота 140px, внешний контент не загружается"
>
	<div class="ub-state-grid">
		<StateCell state="iframe · about:blank · 140px · подсказка о подписке" provenance="real">
			<div class="w-[640px] max-w-full overflow-hidden rounded-2xl border border-border/50">
				<AdIframeSlot iframeUrl="about:blank" heightPx={140} hideForSubscribers />
			</div>
		</StateCell>
		<StateCell state="iframe · 90px · без подсказки" provenance="real">
			<div class="w-[640px] max-w-full overflow-hidden rounded-2xl border border-border/50">
				<AdIframeSlot iframeUrl="about:blank" heightPx={90} hideForSubscribers={false} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/widgets/ad-banner/ad-slot-parts/AdCustomBanner.svelte · AdBannerMedia.svelte"
	provenance="real"
	note="w30 feature-misc: AdCustomBanner + AdBannerMedia — баннер без описания/CTA и только с относительной ссылкой (без target/rel). demo-props (mock): изображение /logo.webp, onBannerClick no-op"
>
	<div class="ub-state-grid">
		<StateCell
			state="custom · пустое описание · fallback CTA · относительная ссылка"
			provenance="real"
		>
			<div class="w-[640px] max-w-full overflow-hidden rounded-2xl border border-border/50">
				<AdCustomBanner banner={BARE_BANNER} hideForSubscribers onBannerClick={() => {}} />
			</div>
		</StateCell>
		<StateCell state="custom · без targetUrl → CTA скрыт" provenance="real">
			<div class="w-[640px] max-w-full overflow-hidden rounded-2xl border border-border/50">
				<AdCustomBanner
					banner={{ ...DEMO_BANNER, targetUrl: '', imageUrl: '' }}
					hideForSubscribers={false}
					onBannerClick={() => {}}
				/>
			</div>
		</StateCell>
		<StateCell state="media · только изображение без описания" provenance="real">
			<div class="w-[640px] max-w-full">
				<AdBannerMedia banner={DEMO_BANNER} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/chat/ui/ChatPinnedBanner.svelte · chat-banner-parts/ChatPinnedMessageButton.svelte · ChatPinnedUnpinButton.svelte"
	provenance="real"
	note="w30 feature-misc: ChatPinnedBanner → ChatPinnedMessageButton + ChatPinnedUnpinButton; модератор/зритель/пусто и листовые части с title/aria-label. demo-props (mock): сообщение и форматтер подставлены, обработчики no-op"
>
	<div class="ub-state-grid">
		<StateCell state="закреплено · модератор · unpin" provenance="real">
			<div class="w-[440px] max-w-full overflow-hidden rounded-xl border border-border/50">
				<ChatPinnedBanner
					pinnedMessage={DEMO_PINNED}
					canModerateChat
					pinnedBy={formatPinnedBy}
					onJump={() => {}}
					onUnpin={() => {}}
				/>
			</div>
		</StateCell>
		<StateCell state="закреплено · зритель · только переход" provenance="real">
			<div class="w-[440px] max-w-full overflow-hidden rounded-xl border border-border/50">
				<ChatPinnedBanner pinnedMessage={DEMO_PINNED} pinnedBy={formatPinnedBy} onJump={() => {}} />
			</div>
		</StateCell>
		<StateCell state="пусто → баннер скрыт" provenance="real">
			<div class="w-[440px] max-w-full">
				<ChatPinnedBanner pinnedMessage={null} canModerateChat onUnpin={() => {}} />
			</div>
		</StateCell>
		<StateCell state="message · автор + текст · hover-переход" provenance="real">
			<div class="w-[360px] max-w-full border-b border-primary/20 bg-primary/10 px-3 py-2">
				<ChatPinnedMessageButton
					author="Закреплено · Север"
					body={DEMO_PINNED.body}
					onJump={() => {}}
				/>
			</div>
		</StateCell>
		<StateCell state="unpin · title и aria-label" provenance="real">
			<ChatPinnedUnpinButton title="Открепить" ariaLabel="Открепить сообщение" onUnpin={() => {}} />
		</StateCell>
	</div>
</Specimen>
