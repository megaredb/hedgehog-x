<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { autosave } from '$lib/actions/autosave';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Switch } from '$lib/components/ui/switch';
	import { Label } from '$lib/components/ui/label';
	import { Textarea } from '$lib/components/ui/textarea';
	import {
		Card,
		CardContent,
		CardDescription,
		CardHeader,
		CardTitle
	} from '$lib/components/ui/card';
	import SocialLinksEditor from '$lib/components/admin/site/SocialLinksEditor.svelte';
	import SocialIconSelect from '$lib/components/admin/site/SocialIconSelect.svelte';
	import BenefitIconSelect from '$lib/components/admin/site/BenefitIconSelect.svelte';
	import CryptoNetworkSelect from '$lib/components/admin/site/CryptoNetworkSelect.svelte';
	import CryptoCoinSelect from '$lib/components/admin/site/CryptoCoinSelect.svelte';
	import BoostyIcon from '$lib/components/ui/brand-icons/BoostyIcon.svelte';
	import TelegramIcon from '$lib/components/ui/brand-icons/TelegramIcon.svelte';
	import TelegramWalletCard from '$lib/components/support/TelegramWalletCard.svelte';
	import CryptoWalletCard from '$lib/components/support/CryptoWalletCard.svelte';
	import SupportCardModal from '$lib/components/support/SupportCardModal.svelte';
	import {
		Code,
		CreditCard,
		ExternalLink,
		Globe,
		Image as ImageIcon,
		Heart,
		Info,
		Radio,
		Languages,
		Link2,
		Megaphone,
		Plus,
		Server,
		Settings,
		Sparkles,
		Trash2,
		Trophy,
		Upload,
		UserRound,
		Users,
		Wallet
	} from '@lucide/svelte';
	import { AD_PLACEMENT_IDS, AD_PLACEMENT_META, type AdSettings } from '$lib/ads/types';
	import { resolveMediaUrl } from '$lib/utils/mirror';
	import AdBannerEditor from '$lib/components/admin/ads/AdBannerEditor.svelte';
	import AdScheduleEditor from '$lib/components/admin/ads/AdScheduleEditor.svelte';
	import R2FilePicker from '$lib/components/admin/content/R2FilePicker.svelte';
	import type { MediaLibraryFile } from '$lib/server/storage/r2';
	import {
		CRYPTO_NETWORK_COINS,
		CRYPTO_NETWORK_COLORS,
		formatCardNumber,
		type CryptoCoin
	} from '$lib/types/site';
	import type {
		SiteBenefit,
		SiteLink,
		SitePerson,
		SiteMirror,
		SiteSocialLink,
		SiteSupportSettings
	} from '$lib/types/site';
	import type { PageData } from './$types';

	type PageKey = 'about' | 'support' | 'community' | 'ads' | 'settings';

	let { data }: { data: PageData } = $props();

	const pageTabs: Array<{ key: PageKey; label: string; icon: typeof Info }> = [
		{ key: 'about', label: 'О сайте', icon: Info },
		{ key: 'support', label: 'Поддержать', icon: Heart },
		{ key: 'community', label: 'Сообщество', icon: Users },
		{ key: 'ads', label: 'Реклама', icon: Megaphone },
		{ key: 'settings', label: 'Настройки', icon: Settings }
	];
	const initialTab = page.url.searchParams.get('tab');
	let activePage = $state<PageKey>(
		initialTab === 'support' ||
			initialTab === 'community' ||
			initialTab === 'ads' ||
			initialTab === 'settings'
			? initialTab
			: 'about'
	);
	let mediaProxyEnabled = $state(untrack(() => data.mediaSettings.mediaProxyEnabled));
	let mirrors = $state<SiteMirror[]>(untrack(() => structuredClone(data.mirrors)));
	let adSettings = $state<AdSettings>(untrack(() => structuredClone(data.adSettings)));
	let selectedBannerId = $state<string | null>(null);
	let pickerOpen = $state(false);
	let pickerType = $state<'image' | 'video' | 'audio'>('image');
	let pickerBannerId = $state<string | null>(null);
	let pickerTarget = $state<'ad' | 'completion'>('ad');
	const selectedBanner = $derived(
		adSettings.banners.find((banner) => banner.id === selectedBannerId) ??
			adSettings.banners[0] ??
			null
	);
	let donorsPageEnabled = $state(untrack(() => data.featureSettings.donorsPageEnabled));
	let donorsLeaderboardUnlimited = $state(
		untrack(() => data.featureSettings.donorsLeaderboardUnlimited)
	);
	let donorsLeaderboardLimit = $state(untrack(() => data.featureSettings.donorsLeaderboardLimit));
	let broadcastViewAll = $state(untrack(() => data.featureSettings.broadcastViewAll));
	let broadcastCreateAll = $state(untrack(() => data.featureSettings.broadcastCreateAll));
	let broadcastCoverUploads = $state(untrack(() => data.featureSettings.broadcastCoverUploads));
	const MB = 1024 * 1024;
	let imageMaxMb = $state(Math.round(untrack(() => data.uploadSettings.imageMaxBytes) / MB));
	let audioMaxMb = $state(Math.round(untrack(() => data.uploadSettings.audioMaxBytes) / MB));
	let videoMaxMb = $state(Math.round(untrack(() => data.uploadSettings.videoMaxBytes) / MB));
	let documentMaxMb = $state(Math.round(untrack(() => data.uploadSettings.documentMaxBytes) / MB));
	let completionAudioEnabled = $state(untrack(() => data.completionAudio.enabled));
	let completionAudioUrl = $state(untrack(() => data.completionAudio.url));
	type PreviewData = {
		qrValue: string;
		copyValue: string;
		copyLabel: string;
		title: string;
		hint: string;
		colorFrom: string;
		colorTo: string;
		colorMid?: string;
		colorEnd?: string;
		accent: string;
		flat?: boolean;
		light?: boolean;
		marqueeRepeat?: number;
		coins?: CryptoCoin[];
		centerLogo?: 'gram' | 'network';
		network?: import('$lib/types/site').CryptoNetwork;
	};
	let previewOpen = $state(false);
	let preview = $state<PreviewData>({
		qrValue: '',
		copyValue: '',
		copyLabel: 'Копировать',
		title: 'QR-код',
		hint: 'Скопируйте значение или сканируйте QR-код.',
		colorFrom: '#0b84ff',
		colorTo: '#2d9cff',
		colorMid: '#2d9cff',
		colorEnd: '#087cf5',
		accent: '#55b7ff',
		marqueeRepeat: 2
	});
	let newTranslatorLinks = $state<SiteSocialLink[]>([]);
	let newTranslatorEnabled = $state(true);
	let newTranslatorOpen = $state(false);
	const translatorLinkMap = $state<Record<string, SiteSocialLink[]>>(
		untrack(() =>
			Object.fromEntries(
				data.translators.map((translator) => [translator.id, structuredClone(translator.links)])
			)
		)
	);
	const translatorEnabledMap = $state<Record<string, boolean>>(
		untrack(() =>
			Object.fromEntries(data.translators.map((translator) => [translator.id, translator.enabled]))
		)
	);

	$effect(() => {
		for (const translator of data.translators) {
			if (!(translator.id in translatorLinkMap)) {
				translatorLinkMap[translator.id] = structuredClone(translator.links);
				translatorEnabledMap[translator.id] = translator.enabled;
			}
		}
	});

	const emptySupport: SiteSupportSettings = {
		boostyEnabled: true,
		boostyUrl: '',
		boostyTitle: '',
		boostyDescription: '',
		cards: [],
		wallets: [],
		telegramWalletEnabled: false,
		telegramWalletAddress: ''
	};

	const initialPages = untrack(() => structuredClone(data.pages));

	let about = $state({
		title: initialPages.about.title,
		intro: initialPages.about.intro,
		content: initialPages.about.content,
		feedbackUrl: initialPages.about.data.feedbackUrl ?? '',
		authorEnabled: initialPages.about.data.authorEnabled !== false,
		authorName: initialPages.about.data.authorName ?? '',
		authorLogoUrl: initialPages.about.data.authorLogoUrl ?? '',
		developers: structuredClone(initialPages.about.data.developers ?? []) as SitePerson[]
	});
	let support = $state({
		title: initialPages.support.title,
		intro: initialPages.support.intro,
		content: initialPages.support.content,
		...(structuredClone(initialPages.support.data.support ?? emptySupport) as SiteSupportSettings)
	});
	let community = $state({
		title: initialPages.community.title,
		intro: initialPages.community.intro,
		content: initialPages.community.content,
		links: structuredClone(initialPages.community.data.communityLinks ?? []) as SiteLink[],
		benefits: structuredClone(initialPages.community.data.benefits ?? []) as SiteBenefit[]
	});

	const currentPage = $derived(
		activePage === 'about' ? about : activePage === 'support' ? support : community
	);

	$effect(() => {
		const tab = page.url.searchParams.get('tab');
		if (
			(tab === 'about' || tab === 'support' || tab === 'community' || tab === 'settings') &&
			tab !== activePage
		) {
			activePage = tab;
		}
	});

	function selectPage(tab: PageKey) {
		activePage = tab;
		const url = new URL(page.url);
		url.searchParams.set('tab', tab);
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(resolve('/admin/site') + '?' + url.searchParams.toString(), {
			replaceState: true,
			noScroll: true,
			keepFocus: true
		});
	}

	function openTelegramPreview() {
		preview = {
			qrValue: support.telegramWalletAddress,
			copyValue: support.telegramWalletAddress,
			copyLabel: 'Копировать адрес',
			title: 'Telegram',
			hint: 'Скопируйте этот адрес или сканируйте QR-код.',
			colorFrom: '#0b84ff',
			colorTo: '#2d9cff',
			colorMid: '#2d9cff',
			colorEnd: '#087cf5',
			accent: '#55b7ff',
			marqueeRepeat: 2,
			centerLogo: 'gram'
		};
		previewOpen = true;
	}

	function openCryptoPreview(wallet: (typeof support.wallets)[number]) {
		const palette = CRYPTO_NETWORK_COLORS[wallet.network];
		preview = {
			qrValue: wallet.address,
			copyValue: wallet.address,
			copyLabel: 'Копировать адрес',
			title: wallet.network,
			hint: 'Скопируйте адрес или сканируйте QR-код.',
			colorFrom: wallet.colorFrom || palette.card,
			colorMid: wallet.colorMid || palette.card,
			colorTo: wallet.colorTo || palette.card,
			accent: palette.accent,
			flat: true,
			light: true,
			marqueeRepeat: 2,
			coins: wallet.coins,
			centerLogo: 'network',
			network: wallet.network
		};
		previewOpen = true;
	}

	function openBankPreview(card: (typeof support.cards)[number]) {
		preview = {
			qrValue: card.payUrl || card.number,
			copyValue: card.number,
			copyLabel: 'Копировать номер карты',
			title: card.label || 'Банковская карта',
			hint: 'Скопируйте номер карты или сканируйте QR-код.',
			colorFrom: card.colorFrom || '#0f172a',
			colorMid: card.colorMid || card.colorTo || '#1e3a8a',
			colorTo: card.colorTo || '#312e81',
			accent: card.colorTo || '#312e81',
			marqueeRepeat: 3
		};
		previewOpen = true;
	}

	function addMirror() {
		const id = `mirror-${globalThis.crypto?.randomUUID?.() ?? Date.now()}`;
		mirrors = [
			...mirrors,
			{ id, label: 'Новое зеркало', description: '', host: '', enabled: true, autoRole: 'none' }
		];
	}

	function removeMirror(id: string) {
		mirrors = mirrors.filter((mirror) => mirror.id !== id);
	}

	function addAdBanner() {
		const id = `banner-${globalThis.crypto?.randomUUID?.().slice(0, 8) ?? Date.now()}`;
		adSettings.banners = [
			...adSettings.banners,
			{
				id,
				enabled: true,
				placement: 'all',
				title: '',
				description: '',
				ctaLabel: 'Подробнее',
				targetUrl: '',
				imageUrl: '',
				videoUrl: '',
				mediaType: 'image',
				accentColor: '',
				weight: 10
			}
		];
		selectedBannerId = id;
	}

	function removeAdBanner(id: string) {
		adSettings.banners = adSettings.banners.filter((banner) => banner.id !== id);
		if (selectedBannerId === id) selectedBannerId = null;
	}

	function openMediaPicker(bannerId: string, type: 'image' | 'video') {
		pickerTarget = 'ad';
		pickerBannerId = bannerId;
		pickerType = type;
		pickerOpen = true;
	}

	function openCompletionAudioPicker() {
		pickerTarget = 'completion';
		pickerType = 'audio';
		pickerOpen = true;
	}

	function handleMediaSelect(file: MediaLibraryFile) {
		if (pickerTarget === 'completion') {
			completionAudioUrl = file.url;
			return;
		}
		const banner = adSettings.banners.find((item) => item.id === pickerBannerId);
		if (!banner) return;
		if (pickerType === 'video') {
			banner.videoUrl = file.url;
			banner.mediaType = 'video';
		} else {
			banner.imageUrl = file.url;
			banner.mediaType = 'image';
		}
	}

	function addDeveloper() {
		about.developers = [
			...about.developers,
			{ enabled: true, userId: '', name: '', role: '', description: '', links: [] }
		];
	}

	function addLink() {
		community.links = [
			...community.links,
			{ enabled: true, title: '', description: '', url: '', icon: 'website' }
		];
	}

	function addCard() {
		support.cards = [
			...support.cards,
			{
				enabled: true,
				brand: '',
				label: '',
				number: '',
				payUrl: '',
				qrUrl: '',
				colorFrom: '#0f172a',
				colorMid: '#1e3a8a',
				colorTo: '#312e81'
			}
		];
	}

	function updateWalletNetwork(
		wallet: {
			network: import('$lib/types/site').CryptoNetwork;
			coins: import('$lib/types/site').CryptoCoin[];
		},
		network: import('$lib/types/site').CryptoNetwork
	) {
		const allowed = CRYPTO_NETWORK_COINS[network];
		const coins = wallet.coins.filter((coin) => allowed.includes(coin));
		wallet.coins = coins.length > 0 ? coins : [allowed[0]];
	}

	function addWallet() {
		support.wallets = [
			...support.wallets,
			{
				enabled: true,
				network: 'ton',
				coins: ['ton'],
				address: '',
				qrUrl: '',
				colorFrom: CRYPTO_NETWORK_COLORS.ton.card,
				colorMid: CRYPTO_NETWORK_COLORS.ton.card,
				colorTo: CRYPTO_NETWORK_COLORS.ton.card
			}
		];
	}

	function addBenefit() {
		community.benefits = [
			...community.benefits,
			{ enabled: true, title: '', description: '', icon: 'sparkles' }
		];
	}

	function pageDataJson(): string {
		if (activePage === 'about') {
			return JSON.stringify({
				feedbackUrl: about.feedbackUrl,
				authorEnabled: about.authorEnabled,
				authorName: about.authorName,
				authorLogoUrl: about.authorLogoUrl,
				developers: about.developers
			});
		}
		if (activePage === 'support') {
			return JSON.stringify({
				support: {
					boostyEnabled: support.boostyEnabled,
					boostyUrl: support.boostyUrl,
					boostyTitle: support.boostyTitle,
					boostyDescription: support.boostyDescription,
					cards: support.cards,
					wallets: support.wallets,
					telegramWalletEnabled: support.telegramWalletEnabled,
					telegramWalletAddress: support.telegramWalletAddress
				}
			});
		}
		return JSON.stringify({ communityLinks: community.links, benefits: community.benefits });
	}
</script>

<svelte:head>
	<title>Сайт | Hedgehog Admin</title>
</svelte:head>

<div class="space-y-6">
	<header>
		<div class="flex items-center gap-2">
			<Globe class="h-5 w-5 text-primary" />
			<h1 class="text-2xl font-bold tracking-tight">Сайт</h1>
		</div>
		<p class="mt-1 max-w-2xl text-sm text-muted-foreground">
			Информация и ссылки на публичных страницах. Изменения сразу отображаются на сайте.
		</p>
	</header>

	<div class="flex flex-wrap gap-1 rounded-xl border bg-muted/30 p-1">
		{#each pageTabs as tab (tab.key)}
			{@const TabIcon = tab.icon}
			<button
				type="button"
				class="inline-flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition {activePage ===
				tab.key
					? 'bg-background text-foreground shadow-sm'
					: 'text-muted-foreground hover:text-foreground'}"
				onclick={() => selectPage(tab.key)}
			>
				<TabIcon class="h-4 w-4" />
				{tab.label}
			</button>
		{/each}
		{#if activePage !== 'settings' && activePage !== 'ads'}
			<a
				href={resolve(
					activePage === 'about' ? '/about' : activePage === 'support' ? '/support' : '/community'
				)}
				target="_blank"
				rel="noopener noreferrer"
				class="ml-auto inline-flex shrink-0 items-center gap-1 px-3 text-xs text-muted-foreground hover:text-foreground"
			>
				Открыть страницу
				<ExternalLink class="h-3 w-3" />
			</a>
		{/if}
	</div>

	{#if activePage === 'ads'}
		<form
			method="POST"
			action="?/saveAdSettings"
			use:enhance={() =>
				async ({ update }) => {
					await update({ reset: false });
				}}
			use:autosave={{ delay: 1000 }}
			class="space-y-6"
		>
			<input type="hidden" name="ads" value={JSON.stringify(adSettings)} />

			<div class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
				<div class="space-y-6">
					<Card class="border-border/60">
						<CardHeader class="pb-3">
							<CardTitle class="flex items-center gap-2 text-base">
								<Megaphone class="h-4 w-4 text-primary" /> Модуль рекламы
							</CardTitle>
							<CardDescription class="mt-1 text-xs">
								Глобальный рубильник, скрытие для подписчиков и отдельные графики показа для каждого
								блока.
							</CardDescription>
						</CardHeader>
						<CardContent class="space-y-3">
							<div
								class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
							>
								<div>
									<p class="text-sm font-semibold">Включить рекламу на сайте</p>
									<p class="text-xs text-muted-foreground">
										При выключении все рекламные слоты полностью скрыты.
									</p>
								</div>
								<Switch
									bind:checked={adSettings.adsEnabled}
									aria-label="Включить рекламу на сайте"
								/>
							</div>
							<div
								class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
							>
								<div>
									<p class="text-sm font-semibold">Скрывать рекламу для подписчиков и админов</p>
									<p class="text-xs text-muted-foreground">
										Пользователи с активной подпиской не будут видеть рекламные блоки.
									</p>
								</div>
								<Switch
									bind:checked={adSettings.hideForSubscribers}
									aria-label="Скрывать рекламу для подписчиков"
								/>
							</div>
						</CardContent>
					</Card>

					<Card class="border-border/60">
						<CardHeader class="pb-3">
							<CardTitle class="text-base">Блоки, провайдеры и графики</CardTitle>
							<CardDescription class="mt-1 text-xs">
								У каждого блока свой провайдер, высота и расписание. Время московское.
							</CardDescription>
						</CardHeader>
						<CardContent class="space-y-3">
							{#each AD_PLACEMENT_IDS as placementId (placementId)}
								{@const meta = AD_PLACEMENT_META[placementId]}
								{@const slot = adSettings.placements[placementId]}
								<div class="space-y-3 rounded-xl border bg-card p-4">
									<div class="flex flex-wrap items-center justify-between gap-2">
										<div>
											<p class="text-sm font-semibold">{meta.label}</p>
											<p class="text-xs text-muted-foreground">{meta.description}</p>
										</div>
										<label class="flex items-center gap-2 text-xs text-muted-foreground">
											Активен
											<Switch bind:checked={slot.enabled} aria-label={`Слот ${meta.label}`} />
										</label>
									</div>

									<div class="grid gap-3 sm:grid-cols-3">
										<div class="space-y-1">
											<Label class="text-xs">Провайдер</Label>
											<select
												bind:value={slot.provider}
												class="h-9 w-full rounded-md border border-input bg-background px-2 text-xs outline-none focus:border-primary"
											>
												<option value="custom">Свои баннеры</option>
												<option value="yandex_rtb">Яндекс РСЯ (RTB)</option>
												<option value="external_iframe">Внешний сервис (iframe)</option>
											</select>
										</div>
										<div class="space-y-1">
											<Label class="text-xs">Высота блока, px</Label>
											<Input
												type="number"
												min={60}
												max={420}
												bind:value={slot.heightPx}
												class="font-mono text-xs"
											/>
										</div>
										{#if slot.provider === 'yandex_rtb'}
											<div class="space-y-1">
												<Label class="text-xs">ID блока РСЯ (blockId)</Label>
												<Input
													bind:value={slot.yandexBlockId}
													placeholder="R-A-123456-1"
													maxlength={64}
													class="font-mono text-xs"
												/>
											</div>
										{:else if slot.provider === 'external_iframe'}
											<div class="space-y-1">
												<Label class="text-xs">HTTPS URL iframe</Label>
												<Input
													bind:value={slot.iframeUrl}
													placeholder="https://partner.example.com/banner"
													maxlength={1024}
													class="text-xs"
												/>
											</div>
										{:else}
											<div class="flex items-end pb-2 text-xs text-muted-foreground">
												Используются активные баннеры из списка ниже.
											</div>
										{/if}
									</div>

									<AdScheduleEditor bind:schedule={slot.schedule} label="График показа блока" />
								</div>
							{/each}
						</CardContent>
					</Card>

					<Card class="border-border/60">
						<CardHeader class="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
							<div>
								<CardTitle class="text-base">Свои баннеры ({adSettings.banners.length})</CardTitle>
								<CardDescription class="mt-1 text-xs">
									Выберите баннер — справа откроется визуальный редактор. Текст и медиа меняются
									прямо в баннере.
								</CardDescription>
							</div>
							<Button
								type="button"
								size="sm"
								variant="outline"
								class="gap-1.5"
								onclick={addAdBanner}
							>
								<Plus class="h-4 w-4" /> Добавить баннер
							</Button>
						</CardHeader>
						<CardContent class="space-y-3">
							{#if adSettings.banners.length === 0}
								<p
									class="rounded-lg border border-dashed p-5 text-center text-xs text-muted-foreground"
								>
									Собственных баннеров пока нет. Нажмите «Добавить баннер», чтобы создать первый.
								</p>
							{:else}
								{#each adSettings.banners as banner (banner.id)}
									<div
										class="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3 {selectedBanner?.id ===
										banner.id
											? 'border-primary/60 ring-1 ring-primary/30'
											: 'border-border'}"
									>
										<div
											class="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted/40"
										>
											{#if banner.mediaType === 'video' && banner.videoUrl}
												<video
													src={resolveMediaUrl(banner.videoUrl)}
													class="h-full w-full object-cover"
													autoplay
													muted
													loop
													playsinline
													preload="metadata"
												></video>
											{:else if banner.imageUrl}
												<img
													src={resolveMediaUrl(banner.imageUrl)}
													alt=""
													class="h-full w-full object-cover"
												/>
											{:else}
												<ImageIcon class="h-5 w-5 text-muted-foreground" />
											{/if}
										</div>
										<div class="min-w-0 flex-1">
											<p class="truncate text-sm font-semibold">
												{banner.title || 'Без заголовка'}
											</p>
											<p class="truncate text-xs text-muted-foreground">
												{banner.placement === 'all'
													? 'Все блоки'
													: AD_PLACEMENT_META[banner.placement].label}
												· вес {banner.weight}
											</p>
										</div>
										<div class="flex items-center gap-2">
											<label class="flex items-center gap-2 text-xs text-muted-foreground">
												Включён
												<Switch bind:checked={banner.enabled} aria-label="Включить баннер" />
											</label>
											<Button
												type="button"
												size="sm"
												variant={selectedBanner?.id === banner.id ? 'default' : 'outline'}
												onclick={() => (selectedBannerId = banner.id)}
											>
												Редактировать
											</Button>
											<Button
												type="button"
												variant="ghost"
												size="icon"
												class="h-8 w-8 text-muted-foreground hover:text-destructive"
												onclick={() => removeAdBanner(banner.id)}
												aria-label="Удалить баннер"
											>
												<Trash2 class="h-4 w-4" />
											</Button>
										</div>
									</div>
								{/each}
							{/if}
						</CardContent>
					</Card>
				</div>

				<aside class="space-y-3 xl:sticky xl:top-4 xl:self-start">
					<Card class="border-border/60">
						<CardHeader class="pb-3">
							<CardTitle class="text-base">Редактор баннера</CardTitle>
							<CardDescription class="mt-1 text-xs">
								Кликните по тексту, чтобы изменить. Медиа выбирается кликом по области.
							</CardDescription>
						</CardHeader>
						<CardContent>
							{#if selectedBanner}
								<div class="space-y-4">
									<div>
										<p class="mb-1.5 text-xs font-medium">Где показывать</p>
										<div class="flex flex-wrap gap-1">
											<button
												type="button"
												class="rounded-md border px-2 py-1 text-[11px] {selectedBanner.placement ===
												'all'
													? 'border-primary bg-primary text-primary-foreground'
													: 'border-border bg-background text-muted-foreground hover:bg-muted'}"
												onclick={() => (selectedBanner.placement = 'all')}
											>
												Все
											</button>
											{#each AD_PLACEMENT_IDS as pid (pid)}
												<button
													type="button"
													class="rounded-md border px-2 py-1 text-[11px] {selectedBanner.placement ===
													pid
														? 'border-primary bg-primary text-primary-foreground'
														: 'border-border bg-background text-muted-foreground hover:bg-muted'}"
													onclick={() => (selectedBanner.placement = pid)}
												>
													{pid === 'catalog_top'
														? 'Каталог'
														: pid === 'book_below_volumes'
															? 'Книга'
															: 'Том'}
												</button>
											{/each}
										</div>
									</div>

									<AdBannerEditor
										banner={selectedBanner}
										height={selectedBanner.placement === 'all'
											? 112
											: adSettings.placements[selectedBanner.placement].heightPx}
										onPickMedia={(type) => openMediaPicker(selectedBanner.id, type)}
									/>

									<label class="block space-y-1">
										<span class="flex items-center justify-between text-xs text-muted-foreground">
											Вес ротации
											<span class="font-mono text-foreground">{selectedBanner.weight}</span>
										</span>
										<input
											type="range"
											min="1"
											max="100"
											bind:value={selectedBanner.weight}
											class="w-full accent-primary"
											aria-label="Вес ротации баннера"
										/>
									</label>

									<div
										class="flex items-center justify-between rounded-lg border bg-muted/20 px-3 py-2"
									>
										<span class="text-xs text-muted-foreground">Баннер включён</span>
										<Switch
											bind:checked={selectedBanner.enabled}
											aria-label="Включить выбранный баннер"
										/>
									</div>
								</div>
							{:else}
								<p
									class="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground"
								>
									Добавьте баннер и выберите его — здесь появится визуальный редактор.
								</p>
							{/if}
						</CardContent>
					</Card>
					<p class="text-[11px] text-muted-foreground">
						График и провайдер применяются к блоку, медиа и текст — к баннеру.
					</p>
				</aside>
			</div>

			<R2FilePicker bind:open={pickerOpen} type={pickerType} onSelect={handleMediaSelect} />
		</form>
	{/if}

	{#if activePage === 'settings'}
		<Card class="border-border/60">
			<CardHeader class="pb-3">
				<CardTitle class="flex items-center gap-2 text-base">
					<Radio class="h-4 w-4 text-primary" /> Аудио завершения тома
				</CardTitle>
				<CardDescription class="mt-1 text-xs">
					Звук, который проигрывается при открытии окна после последней главы тома.
				</CardDescription>
			</CardHeader>
			<CardContent>
				<form
					method="POST"
					action="?/saveCompletionAudioSettings"
					use:enhance={() =>
						async ({ update }) => {
							await update({ reset: false });
						}}
					use:autosave={{ delay: 1000 }}
					class="space-y-4"
				>
					<input
						type="hidden"
						name="completionAudioEnabled"
						value={String(completionAudioEnabled)}
					/>
					<div
						class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
					>
						<div>
							<p class="text-sm font-semibold">Проигрывать аудио</p>
							<p class="text-xs text-muted-foreground">
								Если выключено, окно завершения тома останется без звука.
							</p>
						</div>
						<Switch
							bind:checked={completionAudioEnabled}
							aria-label="Проигрывать аудио завершения тома"
						/>
					</div>
					<div class="space-y-2">
						<Label for="completion-audio-url">Аудиофайл</Label>
						<div class="flex flex-col gap-2 sm:flex-row">
							<Input
								id="completion-audio-url"
								name="completionAudioUrl"
								bind:value={completionAudioUrl}
								maxlength={1024}
								placeholder="/api/media/audio/..."
								class="font-mono text-xs"
							/>
							<Button type="button" variant="outline" size="sm" onclick={openCompletionAudioPicker}>
								Выбрать из R2
							</Button>
						</div>
						{#if completionAudioUrl}
							<audio controls preload="none" src={completionAudioUrl} class="w-full"></audio>
						{/if}
					</div>

					<R2FilePicker bind:open={pickerOpen} type={pickerType} onSelect={handleMediaSelect} />
				</form>
			</CardContent>
		</Card>

		<Card class="border-border/60">
			<CardHeader class="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
				<div>
					<CardTitle class="flex items-center gap-2 text-base">
						<Trophy class="h-4 w-4 text-primary" /> Топ донатеров
					</CardTitle>
					<CardDescription class="mt-1 text-xs">
						Публичная страница рейтинга поддержавших проект. Когда выключена, пункт скрывается из
						меню, а прямой переход отдаёт 404 обычным пользователям (администраторы видят
						предпросмотр).
					</CardDescription>
				</div>
				<a
					href={resolve('/donors')}
					target="_blank"
					rel="noopener noreferrer"
					class="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
				>
					Открыть /donors
					<ExternalLink class="h-3 w-3" />
				</a>
			</CardHeader>
			<CardContent>
				<form
					method="POST"
					action="?/saveFeatureSettings"
					use:enhance={() =>
						async ({ update }) => {
							await update({ reset: false });
						}}
					class="space-y-4"
					use:autosave={{ delay: 900 }}
				>
					<input type="hidden" name="donorsPageEnabled" value={String(donorsPageEnabled)} />
					<input
						type="hidden"
						name="donorsLeaderboardUnlimited"
						value={String(donorsLeaderboardUnlimited)}
					/>
					<input type="hidden" name="broadcastViewAll" value={String(broadcastViewAll)} />
					<input type="hidden" name="broadcastCreateAll" value={String(broadcastCreateAll)} />
					<input type="hidden" name="broadcastCoverUploads" value={String(broadcastCoverUploads)} />
					<div
						class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
					>
						<div>
							<p class="text-sm font-semibold">Показывать страницу «Топ донаторов»</p>
							<p class="text-xs text-muted-foreground">
								Суммы донатов по умолчанию скрыты — отображаются только у пользователей, которые
								сами включили показ суммы в профиле.
							</p>
						</div>
						<Switch
							bind:checked={donorsPageEnabled}
							aria-label="Показывать страницу топа донатеров"
						/>
					</div>
					<div
						class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
					>
						<div>
							<p class="text-sm font-semibold">Не ограничивать число мест</p>
							<p class="text-xs text-muted-foreground">
								Показывать всех донатеров, которые разрешили публикацию (безопасный максимум — 1000
								записей).
							</p>
						</div>
						<Switch
							bind:checked={donorsLeaderboardUnlimited}
							aria-label="Не ограничивать число мест в топе донатеров"
						/>
					</div>
					<div
						class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
					>
						<div>
							<p class="text-sm font-semibold">Сколько мест показывать</p>
							<p class="text-xs text-muted-foreground">
								От 1 до 1000. Действует, когда не включён режим «без ограничения».
							</p>
						</div>
						<Input
							type="number"
							name="donorsLeaderboardLimit"
							min="1"
							max="1000"
							bind:value={donorsLeaderboardLimit}
							disabled={donorsLeaderboardUnlimited}
							class="w-28"
						/>
					</div>
					<div
						class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
					>
						<div>
							<p class="text-sm font-semibold">Смотреть трансляции могут все</p>
							<p class="text-xs text-muted-foreground">
								Снять требование активной подписки для просмотра эфиров и чата.
							</p>
						</div>
						<Switch bind:checked={broadcastViewAll} aria-label="Смотреть трансляции могут все" />
					</div>
					<div
						class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
					>
						<div>
							<p class="text-sm font-semibold">Создавать трансляции могут все</p>
							<p class="text-xs text-muted-foreground">
								Разрешить авторизованным пользователям запускать свои эфиры без подписки.
							</p>
						</div>
						<Switch bind:checked={broadcastCreateAll} aria-label="Создавать трансляции могут все" />
					</div>
					<div
						class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
					>
						<div>
							<p class="text-sm font-semibold">Загружать обложки для трансляций</p>
							<p class="text-xs text-muted-foreground">
								Если выключено, пользователи могут выбрать только изображения, уже загруженные в R2;
								собственная загрузка недоступна.
							</p>
						</div>
						<Switch
							bind:checked={broadcastCoverUploads}
							aria-label="Разрешить загрузку обложек трансляций"
						/>
					</div>
				</form>
			</CardContent>
		</Card>

		<Card class="border-border/60">
			<CardHeader class="pb-3">
				<CardTitle class="flex items-center gap-2 text-base">
					<Upload class="h-4 w-4 text-primary" /> Лимиты загрузки
				</CardTitle>
				<CardDescription class="mt-1 text-xs">
					Максимальный размер файлов в мегабайтах. Лимиты применяются к загрузкам в R2 и к форме
					пользовательской трансляции.
				</CardDescription>
			</CardHeader>
			<CardContent>
				<form
					method="POST"
					action="?/saveUploadSettings"
					use:autosave={{ delay: 900 }}
					class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
				>
					<label class="space-y-1 text-xs">
						<span class="font-medium">Изображения</span>
						<Input type="number" name="imageMaxMb" min="1" max="2048" bind:value={imageMaxMb} />
						<span class="text-[10px] text-muted-foreground">PNG, JPEG, WebP, GIF · МБ</span>
					</label>
					<label class="space-y-1 text-xs">
						<span class="font-medium">Аудио</span>
						<Input type="number" name="audioMaxMb" min="1" max="2048" bind:value={audioMaxMb} />
						<span class="text-[10px] text-muted-foreground">MP3, M4A, OGG, OPUS, WAV, AAC · МБ</span
						>
					</label>
					<label class="space-y-1 text-xs">
						<span class="font-medium">Видео</span>
						<Input type="number" name="videoMaxMb" min="1" max="2048" bind:value={videoMaxMb} />
						<span class="text-[10px] text-muted-foreground">WebM, MP4, MOV, M4V · МБ</span>
					</label>
					<label class="space-y-1 text-xs">
						<span class="font-medium">Документы</span>
						<Input
							type="number"
							name="documentMaxMb"
							min="1"
							max="2048"
							bind:value={documentMaxMb}
						/>
						<span class="text-[10px] text-muted-foreground">PDF, DOCX, XLSX, PPTX, ZIP · МБ</span>
					</label>
				</form>
			</CardContent>
		</Card>

		<Card class="border-border/60">
			<CardHeader class="pb-3">
				<CardTitle class="flex items-center gap-2 text-base">
					<Radio class="h-4 w-4 text-primary" /> Обратная связь
				</CardTitle>
				<CardDescription class="mt-1 text-xs">
					Куда перенаправлять пункт «Обратная связь» в меню сайта.
				</CardDescription>
			</CardHeader>
			<CardContent>
				<form
					method="POST"
					action="?/saveFeedbackSettings"
					use:enhance={() =>
						async ({ update }) => {
							await update({ reset: false });
						}}
					use:autosave={{ delay: 1000 }}
					class="space-y-4"
				>
					<div class="space-y-1.5">
						<Label for="feedback-url">Адрес редиректа</Label>
						<Input
							id="feedback-url"
							name="feedbackUrl"
							bind:value={about.feedbackUrl}
							maxlength={1024}
							placeholder="https://t.me/..."
						/>
					</div>
				</form>
			</CardContent>
		</Card>

		<Card class="border-border/60">
			<CardHeader class="pb-3">
				<CardTitle class="flex items-center gap-2 text-base">
					<Server class="h-4 w-4 text-primary" /> Сеть и зеркала
				</CardTitle>
				<CardDescription class="mt-1 text-xs">
					Публичные зеркала CDN. «Автоматически» выбирает основное зеркало, а на RU-домене — зеркало
					с ролью «Для RU-доменов».
				</CardDescription>
			</CardHeader>
			<CardContent>
				<form
					method="POST"
					action="?/saveMirrors"
					use:enhance={() =>
						async ({ update }) => {
							await update({ reset: false });
						}}
					use:autosave={{ delay: 1000 }}
					class="space-y-4"
				>
					<input type="hidden" name="mirrors" value={JSON.stringify(mirrors)} />
					<input type="hidden" name="mediaProxyEnabled" value={String(mediaProxyEnabled)} />
					<div
						class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
					>
						<div>
							<p class="text-sm font-semibold">Через сайт</p>
							<p class="text-xs text-muted-foreground">
								Проксировать медиа и аудио через сайт. Если выключено — файлы отдаются напрямую с
								основного зеркала; если объекта там нет, сайт отдаёт подписанную ссылку R2.
							</p>
						</div>
						<Switch bind:checked={mediaProxyEnabled} aria-label="Проксировать медиа через сайт" />
					</div>
					<div class="space-y-3">
						{#each mirrors as mirror (mirror.id)}
							<div class="rounded-xl border bg-card p-4">
								<div class="flex items-center gap-2">
									<Input
										bind:value={mirror.label}
										placeholder="Название"
										maxlength={120}
										class="min-w-0 flex-1"
									/>
									<label class="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
										Включено
										<Switch
											bind:checked={mirror.enabled}
											aria-label={`Показывать зеркало ${mirror.label}`}
										/>
									</label>
									<Button
										type="button"
										variant="ghost"
										size="icon"
										class="text-muted-foreground hover:text-destructive"
										onclick={() => removeMirror(mirror.id)}
										aria-label={`Удалить зеркало ${mirror.label}`}
									>
										<Trash2 class="h-4 w-4" />
									</Button>
								</div>
								<div class="mt-2 grid gap-2 sm:grid-cols-[1fr_190px]">
									<Input bind:value={mirror.host} placeholder="files.example.com" maxlength={255} />
									<select
										bind:value={mirror.autoRole}
										class="h-9 rounded-md border border-input bg-background px-2 text-xs outline-none focus:border-primary"
										aria-label={`Автовыбор зеркала ${mirror.label}`}
									>
										<option value="default">Основное</option>
										<option value="ru">Для RU-доменов</option>
										<option value="none">Не выбирать автоматически</option>
									</select>
								</div>
								<Textarea
									bind:value={mirror.description}
									placeholder="Описание для страницы настроек"
									rows={2}
									maxlength={500}
									class="mt-2"
								/>
							</div>
						{/each}
					</div>
					<div class="flex flex-wrap gap-2">
						<Button type="button" variant="outline" size="sm" class="gap-1.5" onclick={addMirror}>
							<Plus class="h-4 w-4" /> Добавить зеркало
						</Button>
					</div>
				</form>
			</CardContent>
		</Card>
	{:else if activePage === 'about' || activePage === 'support' || activePage === 'community'}
		<Card class="border-border/60">
			<CardHeader class="pb-3">
				<CardTitle class="text-base"
					>{pageTabs.find((tab) => tab.key === activePage)?.label}</CardTitle
				>
				<CardDescription class="mt-1 text-xs">
					Заголовок, вступление и дополнительные блоки.
				</CardDescription>
			</CardHeader>
			<CardContent>
				<form
					id="site-page-form"
					method="POST"
					action="?/savePage"
					use:enhance={() =>
						async ({ update }) => {
							await update({ reset: false });
						}}
					use:autosave={{ delay: 1000 }}
					class="space-y-4"
				>
					<input type="hidden" name="key" value={activePage} />
					<input type="hidden" name="data" value={pageDataJson()} />
					<div class="rounded-xl border bg-muted/20 p-4">
						<div class="mb-3 flex items-center gap-2">
							<Info class="h-4 w-4 text-primary" />
							<p class="text-sm font-semibold">Основное</p>
						</div>
						<div class="grid gap-4 md:grid-cols-2">
							<div class="space-y-1.5 md:col-span-2">
								<Label for="site-title">Заголовок</Label>
								<Input
									id="site-title"
									name="title"
									bind:value={currentPage.title}
									maxlength={255}
									required
								/>
							</div>
							<div class="space-y-1.5 md:col-span-2">
								<Label for="site-intro">Вступление</Label>
								<Textarea
									id="site-intro"
									name="intro"
									bind:value={currentPage.intro}
									rows={3}
									maxlength={4000}
								/>
							</div>
							{#if activePage !== 'about'}
								<div class="space-y-1.5 md:col-span-2">
									<Label for="site-content">Дополнительный текст</Label>
									<Textarea
										id="site-content"
										name="content"
										bind:value={currentPage.content}
										rows={4}
										maxlength={12000}
									/>
								</div>
							{/if}
						</div>
					</div>

					{#if activePage === 'about'}
						<div class="rounded-xl border bg-card p-4">
							<div class="mb-4 flex items-center gap-3">
								<div
									class="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border bg-secondary/60"
								>
									{#if about.authorLogoUrl}
										<img
											src={about.authorLogoUrl}
											alt={about.authorName}
											class="h-11 w-11 rounded-xl object-cover"
										/>
									{:else}
										<UserRound class="h-6 w-6 text-muted-foreground" />
									{/if}
								</div>
								<div class="min-w-0 flex-1">
									<p class="flex items-center gap-1.5 text-sm font-semibold">
										<UserRound class="h-4 w-4 text-primary" /> Автор
									</p>
									<p class="text-xs text-muted-foreground">
										Карточка автора на странице «О сайте».
									</p>
								</div>
								<label class="flex items-center gap-2 text-xs text-muted-foreground">
									Показывать
									<Switch bind:checked={about.authorEnabled} aria-label="Показывать автора" />
								</label>
							</div>
							<div class="grid gap-4 md:grid-cols-2">
								<div class="space-y-1.5">
									<Label for="author-name">Имя автора</Label>
									<Input id="author-name" bind:value={about.authorName} maxlength={255} />
								</div>
								<div class="space-y-1.5">
									<Label for="author-logo">Логотип автора (URL)</Label>
									<Input id="author-logo" bind:value={about.authorLogoUrl} maxlength={1024} />
								</div>
								<div class="space-y-1.5 md:col-span-2">
									<Label for="site-content">Описание автора</Label>
									<Textarea
										id="site-content"
										name="content"
										bind:value={currentPage.content}
										rows={3}
										maxlength={12000}
									/>
								</div>
							</div>
						</div>

						<div class="space-y-3">
							<div class="flex items-center justify-between gap-3">
								<div>
									<p class="flex items-center gap-1.5 text-sm font-semibold">
										<Code class="h-4 w-4 text-primary" /> Разработчики
									</p>
									<p class="text-xs text-muted-foreground">Блок «Разработчики» на странице.</p>
								</div>
								<Button
									type="button"
									variant="outline"
									size="sm"
									class="gap-1.5"
									onclick={addDeveloper}
								>
									<Plus class="h-4 w-4" /> Добавить
								</Button>
							</div>
							{#each about.developers as developer, index (index)}
								<div class="rounded-xl border bg-card p-4">
									<div class="flex items-start gap-3">
										<div
											class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-extrabold text-primary"
										>
											{developer.name.charAt(0).toUpperCase() || '?'}
										</div>
										<div class="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
											<Input bind:value={developer.name} placeholder="Имя" maxlength={255} />
											<Input bind:value={developer.role} placeholder="Роль" maxlength={120} />
											<Input
												bind:value={developer.userId}
												placeholder="ID пользователя (необязательно)"
												maxlength={255}
												class="sm:col-span-2"
											/>
										</div>
										<Switch bind:checked={developer.enabled} aria-label="Показывать разработчика" />
										<Button
											type="button"
											variant="ghost"
											size="icon"
											class="text-muted-foreground hover:text-destructive"
											onclick={() =>
												(about.developers = about.developers.filter((_, i) => i !== index))}
											aria-label="Удалить разработчика"
										>
											<Trash2 class="h-4 w-4" />
										</Button>
									</div>
									<div class="mt-3 space-y-3">
										<div class="space-y-1.5">
											<Label>Соцсети</Label>
											<SocialLinksEditor bind:links={developer.links} includeGithub />
										</div>
										<Textarea
											bind:value={developer.description}
											placeholder="Описание"
											rows={2}
											maxlength={2000}
										/>
									</div>
								</div>
							{/each}
						</div>
					{:else if activePage === 'support'}
						<div class="space-y-4">
							<div class="rounded-xl border bg-muted/20 p-4">
								<div class="mb-3 flex items-center justify-between gap-3">
									<div class="flex items-center gap-2">
										<BoostyIcon size={18} class="text-orange-600" />
										<p class="text-sm font-semibold">Boosty</p>
									</div>
									<label class="flex items-center gap-2 text-xs text-muted-foreground">
										Показывать
										<Switch bind:checked={support.boostyEnabled} aria-label="Показывать Boosty" />
									</label>
								</div>
								<div class="grid gap-4 md:grid-cols-2">
									<div class="space-y-1.5 md:col-span-2">
										<Label for="boosty-url">Ссылка</Label>
										<Input
											id="boosty-url"
											type="url"
											bind:value={support.boostyUrl}
											maxlength={1024}
										/>
									</div>
									<div class="space-y-1.5">
										<Label for="boosty-title">Заголовок</Label>
										<Input id="boosty-title" bind:value={support.boostyTitle} maxlength={255} />
									</div>
									<div class="space-y-1.5">
										<Label for="boosty-desc">Описание</Label>
										<Input
											id="boosty-desc"
											bind:value={support.boostyDescription}
											maxlength={1000}
										/>
									</div>
								</div>
							</div>

							<div class="rounded-2xl border bg-card p-4">
								<div class="mb-4 flex items-start justify-between gap-3">
									<div class="flex min-w-0 items-start gap-2">
										<span
											class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-500"
											><TelegramIcon size={16} /></span
										>
										<div>
											<p class="text-sm font-semibold">Telegram</p>
											<p class="text-xs text-muted-foreground">
												Отдельный способ поддержки через Telegram Wallet.
											</p>
										</div>
									</div>
									<label class="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
										Показывать
										<Switch
											bind:checked={support.telegramWalletEnabled}
											aria-label="Показывать Telegram Wallet"
										/>
									</label>
								</div>
								<div class="grid gap-4 lg:grid-cols-[minmax(0,360px)_1fr]">
									<div>
										<button
											type="button"
											class="block w-full max-w-[20rem] text-left transition hover:brightness-105"
											onclick={openTelegramPreview}
											aria-label="Открыть предпросмотр Telegram"
										>
											<TelegramWalletCard />
										</button>
										<p class="mt-2 max-w-[20rem] text-center text-[11px] text-muted-foreground">
											Нажмите на карту, чтобы открыть предпросмотр
										</p>
									</div>
									<div class="space-y-3">
										<div class="space-y-1.5">
											<Label for="telegram-wallet-address">Адрес кошелька</Label>
											<Input
												id="telegram-wallet-address"
												bind:value={support.telegramWalletAddress}
												maxlength={255}
												placeholder="UQ..."
											/>
										</div>
									</div>
								</div>
							</div>

							<div class="space-y-3">
								<div class="flex items-center justify-between gap-3">
									<div class="flex items-center gap-2">
										<Wallet class="h-4 w-4 text-sky-500" />
										<div>
											<p class="text-sm font-semibold">Криптовалюта</p>
											<p class="text-xs text-muted-foreground">
												Можно добавить несколько кошельков и сетей.
											</p>
										</div>
									</div>
									<Button
										type="button"
										variant="outline"
										size="sm"
										class="gap-1.5"
										onclick={addWallet}
									>
										<Plus class="h-4 w-4" /> Добавить кошелёк
									</Button>
								</div>

								{#if support.wallets.length === 0}
									<p class="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
										Кошельки не добавлены.
									</p>
								{/if}

								{#each support.wallets as wallet, index (index)}
									<div class="rounded-2xl border bg-card p-4">
										<div class="mb-4 flex items-start justify-between gap-3">
											<div class="flex min-w-0 items-start gap-2">
												<span
													class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-500"
													><Wallet size={16} /></span
												>
												<div>
													<p class="text-sm font-semibold">Криптокошелёк</p>
													<p class="text-xs text-muted-foreground">Сеть, монеты и адрес.</p>
												</div>
											</div>
											<div class="flex shrink-0 items-center gap-2">
												<label class="flex items-center gap-2 text-xs text-muted-foreground">
													Показывать
													<Switch bind:checked={wallet.enabled} aria-label="Показывать кошелёк" />
												</label>
												<Button
													type="button"
													variant="ghost"
													size="icon"
													class="text-muted-foreground hover:text-destructive"
													onclick={() =>
														(support.wallets = support.wallets.filter((_, i) => i !== index))}
													aria-label="Удалить кошелёк"
												>
													<Trash2 class="h-4 w-4" />
												</Button>
											</div>
										</div>
										<div class="grid gap-4 lg:grid-cols-[minmax(0,320px)_1fr]">
											<div>
												<button
													type="button"
													class="block w-full max-w-[20rem] text-left transition hover:brightness-105"
													onclick={() => openCryptoPreview(wallet)}
													aria-label="Открыть предпросмотр кошелька"
												>
													<CryptoWalletCard {wallet} />
												</button>
											</div>
											<div class="space-y-3">
												<div class="space-y-1.5">
													<Label>Сеть</Label>
													<CryptoNetworkSelect
														bind:value={wallet.network}
														onchange={(network) => updateWalletNetwork(wallet, network)}
													/>
												</div>
												<div class="space-y-1.5">
													<Label>Криптовалюты</Label>
													<CryptoCoinSelect
														bind:coins={wallet.coins}
														allowed={CRYPTO_NETWORK_COINS[wallet.network]}
													/>
												</div>
												<div class="space-y-1.5">
													<Label for="wallet-address-{index}">Адрес</Label>
													<Input
														id="wallet-address-{index}"
														bind:value={wallet.address}
														maxlength={255}
													/>
												</div>
												<div class="grid grid-cols-3 gap-2">
													<label class="space-y-1 text-[11px] text-muted-foreground">
														<span>Цвет 1</span>
														<span class="flex items-center gap-1.5">
															<input
																type="color"
																bind:value={wallet.colorFrom}
																class="h-8 w-8 cursor-pointer rounded border border-border bg-transparent p-0.5"
																aria-label="Первый цвет градиента"
															/>
															<input
																bind:value={wallet.colorFrom}
																maxlength="7"
																class="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 font-mono text-xs"
															/>
														</span>
													</label>
													<label class="space-y-1 text-[11px] text-muted-foreground">
														<span>Цвет 2</span>
														<span class="flex items-center gap-1.5">
															<input
																type="color"
																bind:value={wallet.colorMid}
																class="h-8 w-8 cursor-pointer rounded border border-border bg-transparent p-0.5"
																aria-label="Второй цвет градиента"
															/>
															<input
																bind:value={wallet.colorMid}
																maxlength="7"
																class="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 font-mono text-xs"
															/>
														</span>
													</label>
													<label class="space-y-1 text-[11px] text-muted-foreground">
														<span>Цвет 3</span>
														<span class="flex items-center gap-1.5">
															<input
																type="color"
																bind:value={wallet.colorTo}
																class="h-8 w-8 cursor-pointer rounded border border-border bg-transparent p-0.5"
																aria-label="Третий цвет градиента"
															/>
															<input
																bind:value={wallet.colorTo}
																maxlength="7"
																class="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 font-mono text-xs"
															/>
														</span>
													</label>
												</div>
											</div>
										</div>
									</div>
								{/each}
							</div>
							<div class="space-y-3">
								<div class="flex items-center justify-between gap-3">
									<div class="flex items-center gap-2">
										<CreditCard class="h-4 w-4 text-primary" />
										<div>
											<p class="text-sm font-semibold">Перевод по карте</p>
											<p class="text-xs text-muted-foreground">Можно добавить несколько карт.</p>
										</div>
									</div>
									<Button
										type="button"
										variant="outline"
										size="sm"
										class="gap-1.5"
										onclick={addCard}
									>
										<Plus class="h-4 w-4" /> Добавить карту
									</Button>
								</div>

								{#if support.cards.length === 0}
									<p class="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
										Карты не добавлены.
									</p>
								{/if}

								{#each support.cards as card, index (index)}
									<div class="rounded-2xl border bg-card p-4">
										<div class="mb-4 flex items-start justify-between gap-3">
											<div class="flex min-w-0 items-start gap-2">
												<span
													class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
													><CreditCard size={16} /></span
												>
												<div>
													<p class="text-sm font-semibold">Банковская карта</p>
													<p class="text-xs text-muted-foreground">Реквизиты и внешний вид.</p>
												</div>
											</div>
											<div class="flex shrink-0 items-center gap-2">
												<label class="flex items-center gap-2 text-xs text-muted-foreground">
													Показывать
													<Switch bind:checked={card.enabled} aria-label="Показывать карту" />
												</label>
												<Button
													type="button"
													variant="ghost"
													size="icon"
													class="text-muted-foreground hover:text-destructive"
													onclick={() =>
														(support.cards = support.cards.filter((_, i) => i !== index))}
													aria-label="Удалить карту"
												>
													<Trash2 class="h-4 w-4" />
												</Button>
											</div>
										</div>
										<div class="grid gap-4 lg:grid-cols-[minmax(0,320px)_1fr]">
											<div>
												<div
													class="relative aspect-[1.586/1] w-full max-w-[20rem] cursor-pointer overflow-hidden rounded-2xl p-5 text-white shadow-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
													style={`background: linear-gradient(135deg, ${card.colorFrom || '#0f172a'}, ${card.colorMid || card.colorTo || '#1e3a8a'} 55%, ${card.colorTo || '#312e81'})`}
													role="button"
													tabindex="0"
													onclick={(event) => {
														if ((event.target as HTMLElement).tagName !== 'INPUT')
															openBankPreview(card);
													}}
													onkeydown={(event) => {
														if (event.key === 'Enter' || event.key === ' ') {
															event.preventDefault();
															openBankPreview(card);
														}
													}}
												>
													<div class="relative flex items-start justify-between gap-3">
														<input
															bind:value={card.brand}
															placeholder="Например: HEDGEHOG.INC"
															aria-label="Надпись на карте"
															maxlength={120}
															class="min-w-0 bg-transparent text-sm font-extrabold tracking-[0.12em] text-white outline-none placeholder:text-white/40"
														/>
														<CreditCard class="h-5 w-5 text-white/60" />
													</div>
													<div class="absolute inset-x-5 bottom-5">
														<input
															bind:value={card.label}
															placeholder="Например: Сбербанк"
															aria-label="Название банка"
															maxlength={120}
															class="w-full bg-transparent text-[10px] font-semibold tracking-[0.16em] text-white/65 uppercase outline-none placeholder:text-white/40"
														/>
														<input
															value={card.number}
															oninput={(event) => {
																const formatted = formatCardNumber(event.currentTarget.value);
																event.currentTarget.value = formatted;
																card.number = formatted;
															}}
															placeholder="0000 0000 0000 0000"
															aria-label="Номер карты"
															maxlength={64}
															class="mt-1 w-full bg-transparent font-mono text-lg tracking-[0.12em] text-white outline-none placeholder:text-white/35 sm:text-xl"
														/>
													</div>
												</div>
											</div>
											<div class="space-y-3">
												<div class="space-y-1.5">
													<Label for="card-pay-{index}" class="flex items-center gap-1.5">
														<Link2 class="h-3.5 w-3.5" /> Ссылка на оплату
													</Label>
													<Input
														id="card-pay-{index}"
														type="url"
														bind:value={card.payUrl}
														maxlength={1024}
														placeholder="https://..."
													/>
												</div>
												<div class="grid grid-cols-3 gap-2">
													<label class="space-y-1 text-[11px] text-muted-foreground">
														<span>Цвет 1</span>
														<span class="flex items-center gap-1.5">
															<input
																type="color"
																bind:value={card.colorFrom}
																class="h-8 w-8 cursor-pointer rounded border border-border bg-transparent p-0.5"
																aria-label="Первый цвет градиента"
															/>
															<input
																bind:value={card.colorFrom}
																maxlength="7"
																class="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 font-mono text-xs"
															/>
														</span>
													</label>
													<label class="space-y-1 text-[11px] text-muted-foreground">
														<span>Цвет 2</span>
														<span class="flex items-center gap-1.5">
															<input
																type="color"
																bind:value={card.colorMid}
																class="h-8 w-8 cursor-pointer rounded border border-border bg-transparent p-0.5"
																aria-label="Второй цвет градиента"
															/>
															<input
																bind:value={card.colorMid}
																maxlength="7"
																class="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 font-mono text-xs"
															/>
														</span>
													</label>
													<label class="space-y-1 text-[11px] text-muted-foreground">
														<span>Цвет 3</span>
														<span class="flex items-center gap-1.5">
															<input
																type="color"
																bind:value={card.colorTo}
																class="h-8 w-8 cursor-pointer rounded border border-border bg-transparent p-0.5"
																aria-label="Третий цвет градиента"
															/>
															<input
																bind:value={card.colorTo}
																maxlength="7"
																class="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 font-mono text-xs"
															/>
														</span>
													</label>
												</div>
											</div>
										</div>
									</div>
								{/each}
							</div>
						</div>
						<SupportCardModal bind:open={previewOpen} {...preview} />
					{:else}
						<div class="space-y-3">
							<div class="flex items-center justify-between gap-3">
								<div>
									<p class="flex items-center gap-1.5 text-sm font-semibold">
										<Link2 class="h-4 w-4 text-primary" /> Ссылки сообщества
									</p>
									<p class="text-xs text-muted-foreground">Площадки и каналы.</p>
								</div>
								<Button type="button" variant="outline" size="sm" class="gap-1.5" onclick={addLink}>
									<Plus class="h-4 w-4" /> Добавить
								</Button>
							</div>
							{#each community.links as link, index (index)}
								<div class="rounded-xl border bg-card p-4">
									<div class="flex items-start gap-3">
										<div class="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
											<Input bind:value={link.title} placeholder="Название" maxlength={255} />
											<SocialIconSelect
												bind:value={link.icon}
												types={['vk', 'telegram', 'discord', 'boosty', 'website']}
											/>
										</div>
										<Switch bind:checked={link.enabled} aria-label="Показывать ссылку" />
										<Button
											type="button"
											variant="ghost"
											size="icon"
											class="text-muted-foreground hover:text-destructive"
											onclick={() =>
												(community.links = community.links.filter((_, i) => i !== index))}
											aria-label="Удалить ссылку"
										>
											<Trash2 class="h-4 w-4" />
										</Button>
									</div>
									<div class="mt-3 grid gap-3 md:grid-cols-2">
										<Input
											bind:value={link.url}
											placeholder="https://..."
											maxlength={1024}
											class="md:col-span-2"
										/>
										<Textarea
											bind:value={link.description}
											placeholder="Описание"
											rows={2}
											maxlength={1000}
											class="md:col-span-2"
										/>
									</div>
								</div>
							{/each}
						</div>

						<div class="space-y-3">
							<div class="flex items-center justify-between gap-3">
								<div>
									<p class="flex items-center gap-1.5 text-sm font-semibold">
										<Sparkles class="h-4 w-4 text-primary" /> Преимущества
									</p>
									<p class="text-xs text-muted-foreground">Блок «Почему стоит подписаться».</p>
								</div>
								<Button
									type="button"
									variant="outline"
									size="sm"
									class="gap-1.5"
									onclick={addBenefit}
								>
									<Plus class="h-4 w-4" /> Добавить
								</Button>
							</div>
							{#each community.benefits as benefit, index (index)}
								<div class="rounded-xl border bg-card p-4">
									<div class="flex items-start gap-3">
										<div class="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
											<Input bind:value={benefit.title} placeholder="Заголовок" maxlength={255} />
											<BenefitIconSelect bind:value={benefit.icon} />
										</div>
										<Switch bind:checked={benefit.enabled} aria-label="Показывать преимущество" />
										<Button
											type="button"
											variant="ghost"
											size="icon"
											class="text-muted-foreground hover:text-destructive"
											onclick={() =>
												(community.benefits = community.benefits.filter((_, i) => i !== index))}
											aria-label="Удалить преимущество"
										>
											<Trash2 class="h-4 w-4" />
										</Button>
									</div>
									<Textarea
										bind:value={benefit.description}
										placeholder="Описание"
										rows={2}
										maxlength={1000}
										class="mt-3"
									/>
								</div>
							{/each}
						</div>
					{/if}
				</form>
			</CardContent>
		</Card>
	{/if}

	{#if activePage === 'about'}
		<Card class="border-border/60">
			<CardHeader class="pb-3">
				<CardTitle class="flex items-center gap-2 text-base"
					><Languages class="h-4 w-4 text-primary" /> Переводчики</CardTitle
				>
				<CardDescription class="mt-1 text-xs"
					>Список переводчиков на странице «О сайте».</CardDescription
				>
				<Button
					size="sm"
					variant="outline"
					class="mt-3 gap-1.5"
					onclick={() => (newTranslatorOpen = !newTranslatorOpen)}
				>
					<Plus class="h-4 w-4" />
					{newTranslatorOpen ? 'Свернуть' : 'Добавить переводчика'}
				</Button>
			</CardHeader>
			<CardContent class="space-y-5">
				{#if newTranslatorOpen}
					<form
						method="POST"
						action="?/addTranslator"
						use:enhance
						class="grid gap-3 rounded-xl border bg-muted/20 p-4 md:grid-cols-2"
					>
						<div class="space-y-1.5">
							<Label for="translator-name">Имя</Label>
							<Input
								id="translator-name"
								name="name"
								placeholder="Имя переводчика"
								maxlength={255}
								required
							/>
						</div>
						<div class="space-y-1.5">
							<Label for="translator-role">Роль</Label>
							<Input
								id="translator-role"
								name="role"
								placeholder="Например, переводчик"
								maxlength={120}
							/>
						</div>
						<div class="space-y-1.5">
							<Label for="translator-user-id">ID пользователя</Label>
							<Input
								id="translator-user-id"
								name="userId"
								placeholder="Необязательно"
								maxlength={255}
							/>
						</div>
						<input type="hidden" name="links" value={JSON.stringify(newTranslatorLinks)} />
						<input type="hidden" name="enabled" value={String(newTranslatorEnabled)} />
						<label class="flex items-center gap-2 text-xs text-muted-foreground md:col-span-2">
							Показывать переводчика
							<Switch bind:checked={newTranslatorEnabled} aria-label="Показывать переводчика" />
						</label>
						<div class="space-y-1.5 md:col-span-2">
							<Label>Соцсети</Label>
							<SocialLinksEditor bind:links={newTranslatorLinks} />
						</div>
						<div class="space-y-1.5 md:col-span-2">
							<Label for="translator-description">Описание</Label>
							<Textarea id="translator-description" name="description" rows={2} maxlength={2000} />
						</div>
						<div class="md:col-span-2">
							<Button type="submit" size="sm" class="gap-1.5">Сохранить</Button>
						</div>
					</form>
				{/if}

				{#if data.translators.length === 0}
					<p class="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
						Переводчики пока не добавлены.
					</p>
				{:else}
					<div class="space-y-3">
						{#each data.translators as translator (translator.id)}
							<div class="rounded-xl border bg-card p-4">
								<div class="flex items-start gap-3">
									<div
										class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-extrabold text-primary"
									>
										{translator.name.charAt(0).toUpperCase()}
									</div>
									<div class="min-w-0 flex-1">
										<p class="truncate font-semibold">{translator.name}</p>
										{#if translator.role}<p class="text-xs text-muted-foreground">
												{translator.role}
											</p>{/if}
									</div>
									<form method="POST" action="?/deleteTranslator" use:enhance>
										<input type="hidden" name="id" value={translator.id} />
										<Button
											type="submit"
											variant="ghost"
											size="icon"
											class="h-8 w-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
											title="Удалить переводчика"
											aria-label="Удалить переводчика"
										>
											<Trash2 class="h-4 w-4" />
										</Button>
									</form>
								</div>
								<form
									method="POST"
									action="?/updateTranslator"
									use:enhance
									use:autosave={{ delay: 1000 }}
									class="mt-3 grid gap-3 border-t pt-3 md:grid-cols-2"
								>
									<input type="hidden" name="id" value={translator.id} />
									<div class="space-y-1.5">
										<Label for="edit-name-{translator.id}">Имя</Label>
										<Input
											id="edit-name-{translator.id}"
											name="name"
											value={translator.name}
											maxlength={255}
											required
										/>
									</div>
									<div class="space-y-1.5">
										<Label for="edit-role-{translator.id}">Роль</Label>
										<Input
											id="edit-role-{translator.id}"
											name="role"
											value={translator.role ?? ''}
											maxlength={120}
										/>
									</div>
									<div class="space-y-1.5">
										<Label for="edit-user-{translator.id}">ID пользователя</Label>
										<Input
											id="edit-user-{translator.id}"
											name="userId"
											value={translator.userId ?? ''}
											placeholder="Необязательно"
											maxlength={255}
										/>
									</div>
									<input
										type="hidden"
										name="links"
										value={JSON.stringify(translatorLinkMap[translator.id] ?? [])}
									/>
									<input
										type="hidden"
										name="enabled"
										value={String(translatorEnabledMap[translator.id] ?? true)}
									/>
									<label
										class="flex items-center gap-2 text-xs text-muted-foreground md:col-span-2"
									>
										Показывать переводчика
										<Switch
											bind:checked={translatorEnabledMap[translator.id]}
											aria-label="Показывать переводчика"
										/>
									</label>
									<div class="space-y-1.5 md:col-span-2">
										<Label>Соцсети</Label>
										<SocialLinksEditor bind:links={translatorLinkMap[translator.id]} />
									</div>
									<div class="space-y-1.5 md:col-span-2">
										<Label for="edit-description-{translator.id}">Описание</Label>
										<Textarea
											id="edit-description-{translator.id}"
											name="description"
											value={translator.description ?? ''}
											rows={2}
											maxlength={2000}
										/>
									</div>
								</form>
							</div>
						{/each}
					</div>
				{/if}
			</CardContent>
		</Card>
	{/if}
</div>
