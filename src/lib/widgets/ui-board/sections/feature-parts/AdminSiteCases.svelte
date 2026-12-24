<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import { DEFAULT_AD_SETTINGS, type AdSettings } from '$lib/entities/ad';
	import type {
		SiteBankCard,
		SiteBenefit,
		SiteLink,
		SitePerson,
		SiteSupportSettings
	} from '$lib/shared/types';
	import {
		SiteAboutTab,
		SiteAdsTab,
		SiteCommunityTab,
		SitePageHeader,
		SitePageTabs,
		SiteSettingsTab,
		SiteSupportTab,
		SiteTranslatorsSection,
		createEmptySiteSupport,
		createSiteAdBanner,
		createSiteContentState,
		createSiteTranslatorFormState,
		type SiteBlockDragState,
		type SitePagesSource,
		type SiteTranslatorRow
	} from '$lib/features/admin/ui/site/site-parts';

	const noop = () => {};

	// Demo props only: the components are real, the fixtures below replace page data.
	const DEMO_PERSON = (name: string, role: string, description: string): SitePerson => ({
		enabled: true,
		userId: '',
		name,
		role,
		description,
		links: []
	});

	const DEMO_LINKS: SiteLink[] = [
		{
			enabled: true,
			title: 'Telegram-канал',
			description: 'Новости и анонсы',
			url: 'https://t.me/hedgehog_inc',
			icon: 'telegram'
		},
		{
			enabled: true,
			title: 'Discord',
			description: 'Обсуждения и голосовые',
			url: 'https://discord.gg/hedgehoginc',
			icon: 'discord'
		}
	];

	const DEMO_BENEFITS: SiteBenefit[] = [
		{
			enabled: true,
			title: 'Ранний доступ',
			description: 'Новые главы до публикации',
			icon: 'sparkles'
		},
		{ enabled: true, title: 'Закрытый чат', description: 'Общение с командой', icon: 'message' }
	];

	const DEMO_CARD: SiteBankCard = {
		enabled: true,
		brand: 'HEDGEHOG.INC',
		label: 'Сбербанк',
		number: '4817 7603 3434 7832',
		payUrl: 'https://example.test/pay',
		qrUrl: '',
		colorFrom: '#0f172a',
		colorMid: '#1e3a8a',
		colorTo: '#312e81'
	};

	const DEMO_SUPPORT: SiteSupportSettings = {
		...createEmptySiteSupport(),
		boostyUrl: 'https://boosty.to/hedgehoginc',
		boostyTitle: 'Boosty',
		boostyDescription: 'Ежемесячная подписка и донаты',
		boostyCardLabel: 'Поддержка Boosty',
		telegramWalletAddress: 'UQDemoWalletAddress',
		cards: [DEMO_CARD],
		wallets: [
			{
				enabled: true,
				network: 'ton',
				coins: ['ton', 'usdt'],
				address: 'UQDemoWalletAddress',
				qrUrl: '',
				colorFrom: '#DCEEEB',
				colorMid: '#DCEEEB',
				colorTo: '#DCEEEB'
			}
		]
	};

	const DEMO_PAGES: SitePagesSource = {
		about: {
			title: 'О проекте',
			intro: 'HEDGEHOG.INC — аудиокниги в озвучке команды.',
			content: '',
			data: {
				feedbackUrl: 'https://t.me/hedgehoginc',
				authorName: 'HEDGEHOG.INC',
				developers: [DEMO_PERSON('Алексей Морозов', 'Frontend-разработчик', 'Плеер и интерфейс')],
				credits: [DEMO_PERSON('Мария Соколова', 'Редактор', 'Тексты и вычитка')],
				sectionOrder: ['translators', 'developers', 'credits']
			}
		},
		support: {
			title: 'Поддержать проект',
			intro: 'Поддержка идёт на озвучку новых глав.',
			content: '',
			data: { support: DEMO_SUPPORT }
		},
		community: {
			title: 'Сообщество',
			intro: 'Общение и анонсы.',
			content: '',
			data: { communityLinks: DEMO_LINKS, benefits: DEMO_BENEFITS }
		}
	};

	const DEMO_TRANSLATORS: SiteTranslatorRow[] = [
		{
			id: 'demo-translator-1',
			name: 'Мария Соколова',
			role: 'Переводчик',
			userId: null,
			description: 'Переводы с английского',
			links: [{ enabled: true, type: 'telegram', url: 'https://t.me/demo' }],
			enabled: true
		},
		{
			id: 'demo-translator-2',
			name: 'Иван Петров',
			role: 'Редактор',
			userId: '',
			description: '',
			links: [],
			enabled: false
		}
	];

	function buildAdsFixture(): AdSettings {
		const settings = structuredClone(DEFAULT_AD_SETTINGS);
		settings.adsEnabled = true;
		settings.placements.catalog_top.provider = 'yandex_rtb';
		settings.placements.catalog_top.yandexBlockId = 'R-A-123456-1';
		settings.placements.book_below_volumes.provider = 'external_iframe';
		settings.placements.book_below_volumes.iframeUrl = 'https://partner.example.com/banner';
		const first = createSiteAdBanner('demo-banner-1');
		first.title = 'Летняя распродажа';
		first.description = 'Скидки на озвучку';
		first.placement = 'all';
		first.weight = 60;
		first.ctaLabel = 'Перейти';
		const second = createSiteAdBanner('demo-banner-2');
		second.title = 'Ночной эфир';
		second.placement = 'catalog_top';
		second.enabled = false;
		second.weight = 40;
		settings.banners = [first, second];
		return settings;
	}

	const seeded = createSiteContentState(DEMO_PAGES);
	let about = $state(seeded.about);
	let community = $state(seeded.community);
	let support = $state(seeded.support);
	let aboutBlockDrag = $state<SiteBlockDragState>({ key: null, over: null });
	let translatorForm = $state(createSiteTranslatorFormState(DEMO_TRANSLATORS));

	let siteSettings = $state({
		hideChapterNavButtons: true,
		offlineWarmAll: true,
		timecodeSubmissionsEnabled: true,
		timecodeSubmissionsAccessMode: 'whitelist' as 'all' | 'whitelist',
		donorsPageEnabled: true,
		donorsLeaderboardUnlimited: false,
		donorsLeaderboardLimit: 25,
		feedbackUrl: 'https://t.me/hedgehoginc'
	});

	let adsSettings = $state<AdSettings>(buildAdsFixture());
	let adsDirty = $state(false);
	let adsPending = $state(false);
	let adsSaved = $state(false);
</script>

<Specimen
	file="src/lib/features/admin/ui/site/site-parts/SitePageTabs.svelte"
	provenance="real"
	note="w24 admin-site: шапка страницы (SitePageHeader) и вкладки (SitePageTabs) с ссылкой на публичную страницу. demo-props: activePage=about, onSelect no-op; mock только обработчик."
>
	<StateCell state="вкладки · about активна" provenance="real">
		<div class="w-[900px] max-w-full space-y-4">
			<SitePageHeader />
			<SitePageTabs activePage="about" onSelect={noop} />
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/site/site-parts/SiteAboutTab.svelte"
	provenance="real"
	note="w24 admin-site: вкладка about — автор, developers/credits (AboutPeopleBlock/AboutPersonCard) и SiteTranslatorsSection с add/delete/reorder формами. demo-props: 1 developer, 1 credit, 2 переводчика; фикстуры mock."
>
	<StateCell state="about · автор, люди и переводчики" provenance="real">
		<div class="flex w-[1100px] max-w-full flex-col gap-4">
			<SiteAboutTab bind:about blockDrag={aboutBlockDrag} />
			<SiteTranslatorsSection
				translators={DEMO_TRANSLATORS}
				bind:translatorForm
				bind:sectionOrder={about.sectionOrder}
				blockDrag={aboutBlockDrag}
			/>
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/site/site-parts/SiteCommunityTab.svelte"
	provenance="real"
	note="w24 admin-site: вкладка community — карточки каналов (CommunityLinkCard) и преимуществ (CommunityBenefitCard) с drag/drop. demo-props: 2 ссылки, 2 преимущества; фикстуры mock."
>
	<StateCell state="community · 2 канала и 2 преимущества" provenance="real">
		<div class="w-[1100px] max-w-full">
			<SiteCommunityTab bind:community />
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/site/site-parts/SiteSupportTab.svelte"
	provenance="real"
	note="w24 admin-site: вкладка support — Boosty (SupportBoostyBlock), Telegram (SupportTelegramBlock), кошелёк (SupportWalletCard) и карта (SupportBankCard) с превью и выбором цветов. demo-props: 1 карта, 1 кошелёк; фикстуры mock."
>
	<StateCell state="support · boosty, telegram, кошелёк и карта" provenance="real">
		<div class="w-[1100px] max-w-full">
			<SiteSupportTab bind:support />
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/site/site-parts/SiteSettingsTab.svelte"
	provenance="real"
	note="w24 admin-site: вкладка settings — карточки SiteSettingsCard с SiteSettingsForm (autosave): плеер, офлайн, таймкоды, доноры, фидбек. demo-props: включённые флаги и лимит 25; фикстуры mock."
>
	<StateCell state="settings · плеер, офлайн, таймкоды, доноры, фидбек" provenance="real">
		<div class="w-[1100px] max-w-full">
			<SiteSettingsTab
				bind:hideChapterNavButtons={siteSettings.hideChapterNavButtons}
				bind:offlineWarmAll={siteSettings.offlineWarmAll}
				bind:timecodeSubmissionsEnabled={siteSettings.timecodeSubmissionsEnabled}
				bind:timecodeSubmissionsAccessMode={siteSettings.timecodeSubmissionsAccessMode}
				bind:donorsPageEnabled={siteSettings.donorsPageEnabled}
				bind:donorsLeaderboardUnlimited={siteSettings.donorsLeaderboardUnlimited}
				bind:donorsLeaderboardLimit={siteSettings.donorsLeaderboardLimit}
				bind:feedbackUrl={siteSettings.feedbackUrl}
				isFullAdmin={false}
			/>
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/site/site-parts/SiteAdsTab.svelte"
	provenance="real"
	note="w24 admin-site: вкладка ads — плейсменты (SiteAdPlacementEditor), баннеры (SiteAdBannerRow) и панель баннера (SiteAdBannerPanel); 2 баннера, yandex_rtb и external_iframe. demo-props: фикстуры AdSettings, callbacks no-op."
>
	<StateCell state="ads · 2 баннера и 3 плейсмента" provenance="real">
		<div class="w-[1200px] max-w-full">
			<SiteAdsTab
				bind:settings={adsSettings}
				bind:dirty={adsDirty}
				bind:pending={adsPending}
				bind:saved={adsSaved}
				onCancel={noop}
				onSaved={noop}
			/>
		</div>
	</StateCell>
</Specimen>
