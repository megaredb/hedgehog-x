<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { adminTitle } from '$lib/constants/brand';
	import strings from '$lib/constants/strings';
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import {
		autosave,
		autosaveEnhance,
		dirtyForm,
		notifyAutosave,
		type AutosaveStatus
	} from '$lib/actions/autosave';
	import AdminFormSaveBar from '$lib/components/admin/AdminFormSaveBar.svelte';
	import AutosaveStatusPill from '$lib/components/admin/AutosaveStatusPill.svelte';
	import { preserveScroll } from '$lib/utils/preserve-scroll';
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
		Bell,
		CloudDownload,
		Code,
		CreditCard,
		ExternalLink,
		Globe,
		GripVertical,
		Image as ImageIcon,
		Heart,
		Info,
		Radio,
		Languages,
		Link2,
		Megaphone,
		MessageCircle,
		Plus,
		Settings,
		Sparkles,
		Trash2,
		Trophy,
		UserRound,
		Users,
		Wallet
	} from '@lucide/svelte';
	import { AD_PLACEMENT_IDS, AD_PLACEMENT_META, type AdSettings } from '$lib/ads/types';
	import { resolveMediaUrl } from '$lib/utils/mirror';
	import SocialIcon from '$lib/components/common/SocialIcon.svelte';
	import AdBannerEditor from '$lib/components/admin/ads/AdBannerEditor.svelte';
	import AdScheduleEditor from '$lib/components/admin/ads/AdScheduleEditor.svelte';
	import R2FilePicker from '$lib/components/admin/content/R2FilePicker.svelte';
	import ConfirmModal from '$lib/components/overlay/ConfirmModal.svelte';
	import { adminToast } from '$lib/components/admin/toast.svelte';
	import { formatBytes } from '$lib/utils/format';
	import { HardDrive, RefreshCw } from '@lucide/svelte';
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
		SiteSocialLink,
		SiteSupportSettings
	} from '$lib/types/site';
	import type { PageData } from './$types';

	type PageKey = 'about' | 'support' | 'community' | 'ads' | 'settings';

	let { data }: { data: PageData } = $props();

	const BENEFIT_ICONS = { bell: Bell, message: MessageCircle, sparkles: Sparkles };
	const BENEFIT_COLORS: Record<string, string> = {
		bell: 'bg-amber-500/10 text-amber-500',
		message: 'bg-emerald-500/10 text-emerald-500',
		sparkles: 'bg-violet-500/10 text-violet-500'
	};

	const pageTabs: Array<{ key: PageKey; label: string; icon: typeof Info }> = [
		{ key: 'about', label: strings.admin.siteTabAbout, icon: Info },
		{ key: 'support', label: strings.admin.siteTabSupport, icon: Heart },
		{ key: 'community', label: strings.admin.siteTabCommunity, icon: Users },
		{ key: 'ads', label: strings.admin.siteTabAds, icon: Megaphone },
		{ key: 'settings', label: strings.admin.siteTabSettings, icon: Settings }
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
	let adSettings = $state<AdSettings>(untrack(() => structuredClone(data.adSettings)));
	let adFormEl = $state<HTMLFormElement | null>(null);
	let adDirty = $state(false);
	let adPending = $state(false);
	let adSaved = $state(false);
	let offlineWarmStatus = $state<AutosaveStatus>('idle');
	let donorsStatus = $state<AutosaveStatus>('idle');
	let feedbackStatus = $state<AutosaveStatus>('idle');
	let pageDirty = $state<Record<'about' | 'support' | 'community', boolean>>({
		about: false,
		support: false,
		community: false
	});
	let pagePending = $state(false);
	let pageSaved = $state(false);
	let confirmTabSwitchOpen = $state(false);
	let pendingTabTarget = $state<PageKey | null>(null);
	let translatorDirty = $state<Record<string, boolean>>({});
	let translatorPending = $state<Record<string, boolean>>({});
	let translatorSaved = $state<Record<string, boolean>>({});
	let translatorDrafts = $state<
		Record<string, { name: string; role: string; userId: string; description: string }>
	>(
		untrack(() =>
			Object.fromEntries(
				data.translators.map((translator) => [
					translator.id,
					{
						name: translator.name,
						role: translator.role ?? '',
						userId: translator.userId ?? '',
						description: translator.description ?? ''
					}
				])
			)
		)
	);
	let selectedBannerId = $state<string | null>(null);
	let pickerOpen = $state(false);
	let pickerType = $state<'image' | 'video' | 'audio'>('image');
	let pickerBannerId = $state<string | null>(null);
	const selectedBanner = $derived(
		adSettings.banners.find((banner) => banner.id === selectedBannerId) ??
			adSettings.banners[0] ??
			null
	);
	let offlineWarmAll = $state(untrack(() => data.featureSettings.offlineWarmAll));
	let timecodeSubmissionsEnabled = $state(
		untrack(() => data.featureSettings.timecodeSubmissionsEnabled)
	);
	let timecodeSubmissionsAccessMode = $state<'all' | 'whitelist'>(
		untrack(() => data.featureSettings.timecodeSubmissionsAccessMode)
	);
	let timecodeSettingsStatus = $state<AutosaveStatus>('idle');
	let donorsPageEnabled = $state(untrack(() => data.featureSettings.donorsPageEnabled));
	let donorsLeaderboardUnlimited = $state(
		untrack(() => data.featureSettings.donorsLeaderboardUnlimited)
	);
	let donorsLeaderboardLimit = $state(untrack(() => data.featureSettings.donorsLeaderboardLimit));

	interface OrphanScanReport {
		totalCount: number;
		avatarCount: number;
		broadcastCount: number;
		totalBytes: number;
		truncated: boolean;
		source: 'r2' | 'local' | 'none';
		deleteAllowed?: boolean;
		minAgeHours: number;
		sampleKeys: Array<{ key: string; size: number; lastModified: string | null }>;
	}
	let orphanReport = $state<OrphanScanReport | null>(null);
	let orphanScanning = $state(false);
	let orphanDeleting = $state(false);
	let orphanConfirmOpen = $state(false);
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
		copyLabel: strings.admin.siteQrCopy,
		title: strings.admin.siteQrTitle,
		hint: strings.admin.siteQrHint,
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
			if (!(translator.id in translatorDrafts)) {
				translatorDrafts[translator.id] = {
					name: translator.name,
					role: translator.role ?? '',
					userId: translator.userId ?? '',
					description: translator.description ?? ''
				};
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
			(tab === 'about' ||
				tab === 'support' ||
				tab === 'community' ||
				tab === 'ads' ||
				tab === 'settings') &&
			tab !== activePage
		) {
			activePage = tab;
		}
	});

	function hasUnsavedOnCurrentTab(): boolean {
		if (activePage === 'ads') return adDirty && !adPending;
		if (activePage === 'about' || activePage === 'support' || activePage === 'community') {
			return pageDirty[activePage] && !pagePending;
		}
		return false;
	}

	function applySelectPage(tab: PageKey) {
		activePage = tab;
		pageSaved = false;
		adSaved = false;
		const url = new URL(page.url);
		url.searchParams.set('tab', tab);
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(resolve('/admin/site') + '?' + url.searchParams.toString(), {
			replaceState: true,
			noScroll: true,
			keepFocus: true
		});
	}

	function selectPage(tab: PageKey) {
		if (tab === activePage) return;
		if (hasUnsavedOnCurrentTab()) {
			pendingTabTarget = tab;
			confirmTabSwitchOpen = true;
			return;
		}
		applySelectPage(tab);
	}

	async function scanR2Orphans() {
		if (orphanScanning || orphanDeleting) return;
		orphanScanning = true;
		try {
			const res = await fetch('/api/admin/r2/orphans', { cache: 'no-store' });
			const payload = await res.json().catch(() => null);
			if (!res.ok) {
				adminToast.error(payload?.message ?? strings.admin.siteR2CheckError);
				return;
			}
			orphanReport = payload as OrphanScanReport;
		} catch {
			adminToast.error(strings.admin.siteR2CheckNetworkError);
		} finally {
			orphanScanning = false;
		}
	}

	async function confirmDeleteR2Orphans() {
		if (orphanDeleting) return;
		orphanDeleting = true;
		try {
			const res = await fetch('/api/admin/r2/orphans', { method: 'POST' });
			const payload = await res.json().catch(() => null);
			if (!res.ok) {
				adminToast.error(payload?.message ?? strings.admin.siteR2DeleteError);
				return;
			}
			const deleted = Number(payload?.deletedCount ?? 0);
			const freed = Number(payload?.freedBytes ?? 0);
			const failed = Number(payload?.failedCount ?? 0);
			const remaining = Number(payload?.remainingCount ?? 0);
			orphanConfirmOpen = false;
			if (failed > 0) {
				adminToast.error(
					`${strings.admin.siteR2DeletedPrefix}${deleted} (${formatBytes(freed)})${strings.admin.siteR2DeleteFailedSuffix}${failed}`
				);
			} else if (remaining > 0) {
				adminToast.success(
					`${strings.admin.siteR2DeletedPrefix}${deleted}${strings.admin.siteR2FilesWord}${formatBytes(freed)}${strings.admin.siteR2RemainingPrefix}${remaining}${strings.admin.siteR2RemainingSuffix}`
				);
			} else {
				adminToast.success(
					`${strings.admin.siteR2DeletedPrefix}${deleted}${strings.admin.siteR2FilesWord}${formatBytes(freed)})`
				);
			}
			await scanR2Orphans();
		} catch {
			adminToast.error(strings.admin.siteR2DeleteNetworkError);
		} finally {
			orphanDeleting = false;
		}
	}

	function openTelegramPreview() {
		preview = {
			qrValue: support.telegramWalletAddress,
			copyValue: support.telegramWalletAddress,
			copyLabel: strings.admin.siteCopyAddressLabel,
			title: 'Telegram',
			hint: strings.admin.siteCopyAddressHint,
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
			copyLabel: strings.admin.siteCopyAddressLabel,
			title: wallet.network,
			hint: strings.admin.siteCopyAddressShortHint,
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
			copyLabel: strings.admin.siteCopyCardLabel,
			title: card.label || strings.admin.siteBankCardFallbackTitle,
			hint: strings.admin.siteCopyCardHint,
			colorFrom: card.colorFrom || '#0f172a',
			colorMid: card.colorMid || card.colorTo || '#1e3a8a',
			colorTo: card.colorTo || '#312e81',
			accent: card.colorTo || '#312e81',
			marqueeRepeat: 3
		};
		previewOpen = true;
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
				ctaLabel: strings.admin.siteBannerDefaultCta,
				targetUrl: '',
				imageUrl: '',
				videoUrl: '',
				mediaType: 'image',
				accentColor: '',
				weight: 10
			}
		];
		selectedBannerId = id;
		notifyAutosave(adFormEl);
	}

	function removeAdBanner(id: string) {
		adSettings.banners = adSettings.banners.filter((banner) => banner.id !== id);
		if (selectedBannerId === id) selectedBannerId = null;
		notifyAutosave(adFormEl);
	}

	function openMediaPicker(bannerId: string, type: 'image' | 'video') {
		pickerBannerId = bannerId;
		pickerType = type;
		pickerOpen = true;
	}

	function handleMediaSelect(file: MediaLibraryFile) {
		const banner = adSettings.banners.find((item) => item.id === pickerBannerId);
		if (!banner) return;
		if (pickerType === 'video') {
			banner.videoUrl = file.url;
			banner.mediaType = 'video';
		} else {
			banner.imageUrl = file.url;
			banner.mediaType = 'image';
		}
		notifyAutosave(adFormEl);
	}

	/** Structural edits (add/remove a row) fire no input event, so the form needs a nudge. */
	function touchAutosave(event: Event) {
		notifyAutosave(event.currentTarget as Element);
	}

	let linkDragIndex = $state<number | null>(null);
	let linkDropIndex = $state<number | null>(null);
	let benefitDragIndex = $state<number | null>(null);
	let benefitDropIndex = $state<number | null>(null);

	type CardKind = 'link' | 'benefit';

	function startCardDrag(event: DragEvent, index: number, kind: CardKind) {
		if (kind === 'link') {
			linkDragIndex = index;
			linkDropIndex = null;
		} else {
			benefitDragIndex = index;
			benefitDropIndex = null;
		}
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = 'move';
			event.dataTransfer.setData('text/plain', String(index));
		}
	}

	function overCard(event: DragEvent, index: number, kind: CardKind) {
		if (kind === 'link' ? linkDragIndex === null : benefitDragIndex === null) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
		if (kind === 'link') linkDropIndex = index;
		else benefitDropIndex = index;
	}

	function endCardDrag(kind: CardKind) {
		if (kind === 'link') {
			linkDragIndex = null;
			linkDropIndex = null;
		} else {
			benefitDragIndex = null;
			benefitDropIndex = null;
		}
	}

	function dropCard(event: DragEvent, index: number, kind: CardKind) {
		event.preventDefault();
		const from = kind === 'link' ? linkDragIndex : benefitDragIndex;
		endCardDrag(kind);
		if (from === null || from === index) return;
		if (kind === 'link') {
			const items = [...community.links];
			const [moved] = items.splice(from, 1);
			items.splice(Math.min(index, items.length), 0, moved);
			community.links = items;
		} else {
			const items = [...community.benefits];
			const [moved] = items.splice(from, 1);
			items.splice(Math.min(index, items.length), 0, moved);
			community.benefits = items;
		}
		// Structural change fires no input event, so nudge the autosave form.
		touchAutosave(event);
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
	<title>{adminTitle(strings.admin.siteTitle)}</title>
</svelte:head>

<div class="space-y-6">
	<header>
		<div class="flex items-center gap-2">
			<Globe class="h-5 w-5 text-primary" />
			<h1 class="text-2xl font-bold tracking-tight">{strings.admin.siteTitle}</h1>
		</div>
		<p class="mt-1 max-w-2xl text-sm text-muted-foreground">
			{strings.admin.siteSubtitle}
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
				{strings.admin.siteOpenPageLink}
				<ExternalLink class="h-3 w-3" />
			</a>
		{/if}
	</div>

	{#if activePage === 'ads'}
		<form
			bind:this={adFormEl}
			method="POST"
			action="?/saveAdSettings"
			use:enhance={() => {
				adPending = true;
				return async ({ update, result }) => {
					await preserveScroll(() => update({ reset: false, invalidateAll: false }));
					adPending = false;
					if (result.type === 'success') {
						adDirty = false;
						adSaved = true;
					}
				};
			}}
			use:dirtyForm={{
				onDirtyChange: (v) => {
					adDirty = v;
					if (v) adSaved = false;
				}
			}}
			class="space-y-6"
		>
			<input type="hidden" name="ads" value={JSON.stringify(adSettings)} />
			<AdminFormSaveBar dirty={adDirty} pending={adPending} justSaved={adSaved} />

			<div class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
				<div class="space-y-6">
					<Card class="border-border/60">
						<CardHeader class="pb-3">
							<CardTitle class="flex items-center gap-2 text-base">
								<Megaphone class="h-4 w-4 text-primary" />
								{strings.admin.siteAdsModuleTitle}
							</CardTitle>
							<CardDescription class="mt-1 text-xs">
								{strings.admin.siteAdsModuleDesc}
							</CardDescription>
						</CardHeader>
						<CardContent class="space-y-3">
							<div
								class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
							>
								<div>
									<p class="text-sm font-semibold">{strings.admin.siteAdsEnableLabel}</p>
									<p class="text-xs text-muted-foreground">
										{strings.admin.siteAdsEnableDesc}
									</p>
								</div>
								<Switch
									bind:checked={adSettings.adsEnabled}
									aria-label={strings.admin.siteAdsEnableLabel}
								/>
							</div>
							<div
								class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
							>
								<div>
									<p class="text-sm font-semibold">{strings.admin.siteAdsHideForSubsLabel}</p>
									<p class="text-xs text-muted-foreground">
										{strings.admin.siteAdsHideForSubsDesc}
									</p>
								</div>
								<Switch
									bind:checked={adSettings.hideForSubscribers}
									aria-label={strings.admin.siteAdsHideForSubsLabel}
								/>
							</div>
						</CardContent>
					</Card>

					<Card class="border-border/60">
						<CardHeader class="pb-3">
							<CardTitle class="text-base">{strings.admin.siteAdsBlocksTitle}</CardTitle>
							<CardDescription class="mt-1 text-xs">
								{strings.admin.siteAdsBlocksDesc}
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
											{strings.admin.siteAdsSlotActive}
											<Switch
												bind:checked={slot.enabled}
												aria-label={`${strings.admin.siteAdsSlotAriaPrefix}${meta.label}`}
											/>
										</label>
									</div>

									<div class="grid gap-3 sm:grid-cols-3">
										<div class="space-y-1">
											<Label class="text-xs">{strings.admin.siteAdsProviderLabel}</Label>
											<select
												bind:value={slot.provider}
												class="h-9 w-full rounded-md border border-input bg-background px-2 text-xs outline-none focus:border-primary"
											>
												<option value="custom">{strings.admin.siteAdsProviderCustom}</option>
												<option value="yandex_rtb">{strings.admin.siteAdsProviderYandex}</option>
												<option value="external_iframe"
													>{strings.admin.siteAdsProviderIframe}</option
												>
											</select>
										</div>
										<div class="space-y-1">
											<Label class="text-xs">{strings.admin.siteAdsBlockHeightLabel}</Label>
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
												<Label class="text-xs">{strings.admin.siteAdsRtbBlockIdLabel}</Label>
												<Input
													bind:value={slot.yandexBlockId}
													placeholder="R-A-123456-1"
													maxlength={64}
													class="font-mono text-xs"
												/>
											</div>
										{:else if slot.provider === 'external_iframe'}
											<div class="space-y-1">
												<Label class="text-xs">{strings.admin.siteAdsIframeUrlLabel}</Label>
												<Input
													bind:value={slot.iframeUrl}
													placeholder="https://partner.example.com/banner"
													maxlength={1024}
													class="text-xs"
												/>
											</div>
										{:else}
											<div class="flex items-end pb-2 text-xs text-muted-foreground">
												{strings.admin.siteAdsCustomBannersHint}
											</div>
										{/if}
									</div>

									<AdScheduleEditor
										bind:schedule={slot.schedule}
										label={strings.admin.siteAdsBlockScheduleLabel}
									/>
								</div>
							{/each}
						</CardContent>
					</Card>

					<Card class="border-border/60">
						<CardHeader class="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
							<div>
								<CardTitle class="text-base"
									>{strings.admin.siteAdsCustomBannersTitle} ({adSettings.banners
										.length})</CardTitle
								>
								<CardDescription class="mt-1 text-xs">
									{strings.admin.siteAdsCustomBannersDesc}
								</CardDescription>
							</div>
							<Button
								type="button"
								size="sm"
								variant="outline"
								class="gap-1.5"
								onclick={addAdBanner}
							>
								<Plus class="h-4 w-4" />
								{strings.admin.siteAdsAddBannerBtn}
							</Button>
						</CardHeader>
						<CardContent class="space-y-3">
							{#if adSettings.banners.length === 0}
								<p
									class="rounded-lg border border-dashed p-5 text-center text-xs text-muted-foreground"
								>
									{strings.admin.siteAdsNoBanners}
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
												{banner.title || strings.admin.siteAdsUntitledBanner}
											</p>
											<p class="truncate text-xs text-muted-foreground">
												{banner.placement === 'all'
													? strings.admin.siteAdsAllBlocks
													: AD_PLACEMENT_META[banner.placement].label}
												{strings.admin.siteAdsWeightPrefix}{banner.weight}
											</p>
										</div>
										<div class="flex items-center gap-2">
											<label class="flex items-center gap-2 text-xs text-muted-foreground">
												{strings.admin.siteAdsBannerEnabled}
												<Switch
													bind:checked={banner.enabled}
													aria-label={strings.admin.siteAdsEnableBannerAria}
												/>
											</label>
											<Button
												type="button"
												size="sm"
												variant={selectedBanner?.id === banner.id ? 'default' : 'outline'}
												onclick={() => (selectedBannerId = banner.id)}
											>
												{strings.common.edit}
											</Button>
											<Button
												type="button"
												variant="ghost"
												size="icon"
												class="h-8 w-8 text-muted-foreground hover:text-destructive"
												onclick={() => removeAdBanner(banner.id)}
												aria-label={strings.admin.siteAdsDeleteBannerAria}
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
							<CardTitle class="text-base">{strings.admin.siteAdsBannerEditorTitle}</CardTitle>
							<CardDescription class="mt-1 text-xs">
								{strings.admin.siteAdsBannerEditorDesc}
							</CardDescription>
						</CardHeader>
						<CardContent>
							{#if selectedBanner}
								<div class="space-y-4">
									<div>
										<p class="mb-1.5 text-xs font-medium">{strings.admin.siteAdsWhereShowLabel}</p>
										<div class="flex flex-wrap gap-1">
											<button
												type="button"
												class="rounded-md border px-2 py-1 text-[11px] {selectedBanner.placement ===
												'all'
													? 'border-primary bg-primary text-primary-foreground'
													: 'border-border bg-background text-muted-foreground hover:bg-muted'}"
												onclick={(event) => {
													selectedBanner.placement = 'all';
													touchAutosave(event);
												}}
											>
												{strings.admin.siteAdsPlacementAll}
											</button>
											{#each AD_PLACEMENT_IDS as pid (pid)}
												<button
													type="button"
													class="rounded-md border px-2 py-1 text-[11px] {selectedBanner.placement ===
													pid
														? 'border-primary bg-primary text-primary-foreground'
														: 'border-border bg-background text-muted-foreground hover:bg-muted'}"
													onclick={(event) => {
														selectedBanner.placement = pid;
														touchAutosave(event);
													}}
												>
													{pid === 'catalog_top'
														? strings.admin.siteAdsPlacementCatalog
														: pid === 'book_below_volumes'
															? strings.admin.siteAdsPlacementBook
															: strings.admin.siteAdsPlacementVolume}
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
											{strings.admin.siteAdsRotationWeightLabel}
											<span class="font-mono text-foreground">{selectedBanner.weight}</span>
										</span>
										<input
											type="range"
											min="1"
											max="100"
											bind:value={selectedBanner.weight}
											class="w-full accent-primary"
											aria-label={strings.admin.siteAdsRotationWeightAria}
										/>
									</label>

									<div
										class="flex items-center justify-between rounded-lg border bg-muted/20 px-3 py-2"
									>
										<span class="text-xs text-muted-foreground"
											>{strings.admin.siteAdsSelectedBannerEnabled}</span
										>
										<Switch
											bind:checked={selectedBanner.enabled}
											aria-label={strings.admin.siteAdsSelectedBannerAria}
										/>
									</div>
								</div>
							{:else}
								<p
									class="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground"
								>
									{strings.admin.siteAdsSelectBannerHint}
								</p>
							{/if}
						</CardContent>
					</Card>
					<p class="text-[11px] text-muted-foreground">
						{strings.admin.siteAdsSidebarNote}
					</p>
				</aside>
			</div>

			<R2FilePicker bind:open={pickerOpen} type={pickerType} onSelect={handleMediaSelect} />
		</form>
	{/if}

	{#if activePage === 'settings'}
		<Card class="border-border/60">
			<CardHeader class="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
				<div>
					<CardTitle class="flex items-center gap-2 text-base">
						<CloudDownload class="h-4 w-4 text-primary" />
						{strings.admin.siteOfflineTitle}
					</CardTitle>
					<CardDescription class="mt-1 text-xs">
						{strings.admin.siteOfflineDesc}
					</CardDescription>
				</div>
				<AutosaveStatusPill status={offlineWarmStatus} />
			</CardHeader>
			<CardContent>
				<form
					method="POST"
					action="?/saveFeatureSettings"
					use:enhance={autosaveEnhance()}
					use:autosave={{
						delay: 700,
						onStatusChange: (status) => {
							offlineWarmStatus = status;
						}
					}}
					class="space-y-4"
				>
					<input type="hidden" name="offlineWarmAll" value={String(offlineWarmAll)} />
					<div
						class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
					>
						<div>
							<p class="text-sm font-semibold">{strings.admin.siteOfflineWarmAllLabel}</p>
							<p class="text-xs text-muted-foreground">
								{strings.admin.siteOfflineWarmAllDesc}
							</p>
						</div>
						<Switch
							bind:checked={offlineWarmAll}
							aria-label={strings.admin.siteOfflineWarmAllLabel}
						/>
					</div>
				</form>
			</CardContent>
		</Card>

		<Card class="border-border/60">
			<CardHeader class="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
				<div>
					<CardTitle class="text-base">Таймкоды сообщества (тестовая среда)</CardTitle>
					<CardDescription class="mt-1 text-xs">
						Позволяет участникам предлагать таймкоды сцен и привязки иллюстраций на модерацию.
					</CardDescription>
				</div>
				<AutosaveStatusPill status={timecodeSettingsStatus} />
			</CardHeader>
			<CardContent>
				<form
					method="POST"
					action="?/saveFeatureSettings"
					use:enhance={autosaveEnhance()}
					use:autosave={{
						delay: 700,
						onStatusChange: (status) => {
							timecodeSettingsStatus = status;
						}
					}}
					class="space-y-4"
				>
					<input
						type="hidden"
						name="timecodeSubmissionsEnabled"
						value={String(timecodeSubmissionsEnabled)}
					/>
					<input
						type="hidden"
						name="timecodeSubmissionsAccessMode"
						value={timecodeSubmissionsAccessMode}
					/>
					<div
						class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
					>
						<div>
							<p class="text-sm font-semibold">Приём таймкодов от пользователей</p>
							<p class="text-xs text-muted-foreground">
								Включает кнопку «Предложить таймкод» в плеере и на вкладке иллюстраций.
							</p>
						</div>
						<Switch
							bind:checked={timecodeSubmissionsEnabled}
							aria-label="Приём таймкодов от пользователей"
						/>
					</div>

					<div
						class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
					>
						<div>
							<p class="text-sm font-semibold">Доступ участников</p>
							<p class="text-xs text-muted-foreground">
								«Все авторизованные» — кроме чёрного списка. «Белый список» — только выбранные
								пользователи и админы.
							</p>
						</div>
						<select
							class="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
							bind:value={timecodeSubmissionsAccessMode}
						>
							<option value="all">Все авторизованные</option>
							<option value="whitelist">Только белый список</option>
						</select>
					</div>
				</form>
			</CardContent>
		</Card>

		<Card class="border-border/60">
			<CardHeader class="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
				<div>
					<CardTitle class="flex items-center gap-2 text-base">
						<Trophy class="h-4 w-4 text-primary" />
						{strings.admin.siteDonorsTitle}
					</CardTitle>
					<CardDescription class="mt-1 text-xs">
						{strings.admin.siteDonorsDesc}
					</CardDescription>
				</div>
				<div class="flex items-center gap-2">
					<AutosaveStatusPill status={donorsStatus} />
					<a
						href={resolve('/donors')}
						target="_blank"
						rel="noopener noreferrer"
						class="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
					>
						{strings.admin.siteDonorsOpenLink}
						<ExternalLink class="h-3 w-3" />
					</a>
				</div>
			</CardHeader>
			<CardContent>
				<form
					method="POST"
					action="?/saveFeatureSettings"
					use:enhance={autosaveEnhance()}
					class="space-y-4"
					use:autosave={{
						delay: 700,
						onStatusChange: (status) => {
							donorsStatus = status;
						}
					}}
				>
					<input type="hidden" name="donorsPageEnabled" value={String(donorsPageEnabled)} />
					<input
						type="hidden"
						name="donorsLeaderboardUnlimited"
						value={String(donorsLeaderboardUnlimited)}
					/>
					<div
						class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
					>
						<div>
							<p class="text-sm font-semibold">{strings.admin.siteDonorsShowPageLabel}</p>
							<p class="text-xs text-muted-foreground">
								{strings.admin.siteDonorsShowPageDesc}
							</p>
						</div>
						<Switch
							bind:checked={donorsPageEnabled}
							aria-label={strings.admin.siteDonorsShowPageLabel}
						/>
					</div>
					<div
						class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
					>
						<div>
							<p class="text-sm font-semibold">{strings.admin.siteDonorsUnlimitedLabel}</p>
							<p class="text-xs text-muted-foreground">
								{strings.admin.siteDonorsUnlimitedDesc}
							</p>
						</div>
						<Switch
							bind:checked={donorsLeaderboardUnlimited}
							aria-label={strings.admin.siteDonorsUnlimitedLabel}
						/>
					</div>
					<div
						class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
					>
						<div>
							<p class="text-sm font-semibold">{strings.admin.siteDonorsLimitLabel}</p>
							<p class="text-xs text-muted-foreground">
								{strings.admin.siteDonorsLimitDesc}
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
				</form>
			</CardContent>
		</Card>

		<Card class="border-border/60">
			<CardHeader class="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
				<div>
					<CardTitle class="flex items-center gap-2 text-base">
						<Radio class="h-4 w-4 text-primary" />
						{strings.admin.siteFeedbackTitle}
					</CardTitle>
					<CardDescription class="mt-1 text-xs">
						{strings.admin.siteFeedbackDesc}
					</CardDescription>
				</div>
				<AutosaveStatusPill status={feedbackStatus} />
			</CardHeader>
			<CardContent>
				<form
					method="POST"
					action="?/saveFeedbackSettings"
					use:enhance={autosaveEnhance()}
					use:autosave={{
						delay: 1000,
						onStatusChange: (status) => {
							feedbackStatus = status;
						}
					}}
					class="space-y-4"
				>
					<div class="space-y-1.5">
						<Label for="feedback-url">{strings.admin.siteFeedbackUrlLabel}</Label>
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

		{#if data.isFullAdmin}
			<Card class="border-border/60">
				<CardHeader class="pb-3">
					<CardTitle class="flex items-center gap-2 text-base">
						<HardDrive class="h-4 w-4 text-primary" />
						{strings.admin.siteOrphansTitle}
					</CardTitle>
					<CardDescription class="mt-1 text-xs">
						{strings.admin.siteOrphansDescPrefix}<code>avatars/</code>{strings.admin
							.siteOrphansDescMiddle}<code>broadcasts/</code>{strings.admin.siteOrphansDescSuffix}
					</CardDescription>
				</CardHeader>
				<CardContent class="space-y-4">
					<div class="flex flex-wrap items-center gap-2">
						<Button
							type="button"
							variant="outline"
							size="sm"
							disabled={orphanScanning || orphanDeleting}
							onclick={() => void scanR2Orphans()}
						>
							<RefreshCw class="mr-1.5 h-3.5 w-3.5 {orphanScanning ? 'animate-spin' : ''}" />
							{orphanScanning
								? strings.admin.siteOrphansChecking
								: strings.admin.siteOrphansCheckBtn}
						</Button>
						{#if orphanReport && orphanReport.totalCount > 0 && orphanReport.deleteAllowed !== false}
							<Button
								type="button"
								variant="destructive"
								size="sm"
								disabled={orphanScanning || orphanDeleting}
								onclick={() => (orphanConfirmOpen = true)}
							>
								<Trash2 class="mr-1.5 h-3.5 w-3.5" />
								{strings.admin.siteOrphansDeleteFoundPrefix}{orphanReport.totalCount})
							</Button>
						{/if}
					</div>

					{#if orphanReport}
						<div class="space-y-2 rounded-xl border bg-muted/20 p-4 text-xs">
							{#if orphanReport.source === 'r2' && orphanReport.deleteAllowed === false}
								<p class="text-amber-600 dark:text-amber-400">
									{strings.admin.siteOrphansDeleteDisabledNotePrefix}<code
										>R2_ALLOW_DELETE=true</code
									>).
								</p>
							{/if}
							{#if orphanReport.source === 'none'}
								<p class="text-muted-foreground">{strings.admin.siteOrphansNotConfigured}</p>
							{:else if orphanReport.totalCount === 0}
								<p class="font-medium text-emerald-600 dark:text-emerald-400">
									{strings.admin.siteOrphansNoneFoundPrefix}{orphanReport.minAgeHours}{strings.admin
										.siteOrphansNoneFoundSuffix}
								</p>
							{:else}
								<div class="flex flex-wrap items-center justify-between gap-2">
									<p class="font-semibold">
										{strings.admin.siteOrphansFoundPrefix}{orphanReport.totalCount}{strings.admin
											.siteOrphansFoundAvatars}{orphanReport.avatarCount}{strings.admin
											.siteOrphansFoundCovers}{orphanReport.broadcastCount})
									</p>
									<span class="font-mono text-muted-foreground">
										{formatBytes(orphanReport.totalBytes)}
									</span>
								</div>
								{#if orphanReport.truncated}
									<p class="text-amber-600 dark:text-amber-400">
										{strings.admin.siteOrphansTruncatedNote}
									</p>
								{/if}
								{#if orphanReport.sampleKeys.length > 0}
									<details class="pt-1">
										<summary
											class="cursor-pointer font-medium text-muted-foreground hover:text-foreground"
										>
											{strings.admin.siteOrphansSamplePrefix}{orphanReport.sampleKeys
												.length}{strings.admin.siteOrphansSampleMiddle}{orphanReport.totalCount})
										</summary>
										<ul
											class="mt-2 max-h-44 space-y-1 overflow-y-auto overscroll-contain rounded-lg border bg-background/60 p-2 font-mono text-[11px]"
										>
											{#each orphanReport.sampleKeys as item (item.key)}
												<li class="flex items-center justify-between gap-2">
													<span class="truncate">{item.key}</span>
													<span class="shrink-0 text-muted-foreground"
														>{formatBytes(item.size)}</span
													>
												</li>
											{/each}
										</ul>
									</details>
								{/if}
							{/if}
						</div>
					{/if}
				</CardContent>
			</Card>
		{/if}
	{:else if activePage === 'about' || activePage === 'support' || activePage === 'community'}
		<Card class="border-border/60">
			<CardHeader class="pb-3">
				<CardTitle class="text-base"
					>{pageTabs.find((tab) => tab.key === activePage)?.label}</CardTitle
				>
				<CardDescription class="mt-1 text-xs">
					{strings.admin.sitePageDesc}
				</CardDescription>
			</CardHeader>
			<CardContent>
				{#key activePage}
					{@const currentTabKey = activePage}
					<form
						id="site-page-form"
						method="POST"
						action="?/savePage"
						use:enhance={() => {
							pagePending = true;
							return async ({ update, result }) => {
								await preserveScroll(() => update({ reset: false, invalidateAll: false }));
								pagePending = false;
								if (result.type === 'success') {
									pageDirty[currentTabKey] = false;
									pageSaved = true;
								}
							};
						}}
						use:dirtyForm={{
							onDirtyChange: (v) => {
								pageDirty[currentTabKey] = v;
								if (v) pageSaved = false;
							}
						}}
						class="space-y-4"
					>
						<AdminFormSaveBar
							dirty={pageDirty[currentTabKey]}
							pending={pagePending}
							justSaved={pageSaved}
						/>
						<input type="hidden" name="key" value={activePage} />
						<input type="hidden" name="data" value={pageDataJson()} />
						<div class="rounded-xl border bg-muted/20 p-4">
							<div class="mb-3 flex items-center gap-2">
								<Info class="h-4 w-4 text-primary" />
								<p class="text-sm font-semibold">{strings.admin.siteMainSectionTitle}</p>
							</div>
							<div class="grid gap-4 md:grid-cols-2">
								<div class="space-y-1.5 md:col-span-2">
									<Label for="site-title">{strings.admin.siteTitleFieldLabel}</Label>
									<Input
										id="site-title"
										name="title"
										bind:value={currentPage.title}
										maxlength={255}
										required
									/>
								</div>
								<div class="space-y-1.5 md:col-span-2">
									<Label for="site-intro">{strings.admin.siteIntroFieldLabel}</Label>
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
										<Label for="site-content">{strings.admin.siteExtraTextFieldLabel}</Label>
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
											<UserRound class="h-4 w-4 text-primary" />
											{strings.admin.siteAuthorTitle}
										</p>
										<p class="text-xs text-muted-foreground">
											{strings.admin.siteAuthorCardDesc}
										</p>
									</div>
									<label class="flex items-center gap-2 text-xs text-muted-foreground">
										{strings.admin.siteShowLabel}
										<Switch
											bind:checked={about.authorEnabled}
											aria-label={strings.admin.siteShowAuthorAria}
										/>
									</label>
								</div>
								<div class="grid gap-4 md:grid-cols-2">
									<div class="space-y-1.5">
										<Label for="author-name">{strings.admin.siteAuthorNameLabel}</Label>
										<Input id="author-name" bind:value={about.authorName} maxlength={255} />
									</div>
									<div class="space-y-1.5">
										<Label for="author-logo">{strings.admin.siteAuthorLogoLabel}</Label>
										<Input id="author-logo" bind:value={about.authorLogoUrl} maxlength={1024} />
									</div>
									<div class="space-y-1.5 md:col-span-2">
										<Label for="site-content">{strings.admin.siteAuthorDescLabel}</Label>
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
											<Code class="h-4 w-4 text-primary" />
											{strings.admin.siteDevelopersTitle}
										</p>
										<p class="text-xs text-muted-foreground">{strings.admin.siteDevelopersDesc}</p>
									</div>
									<Button
										type="button"
										variant="outline"
										size="sm"
										class="gap-1.5"
										onclick={(event) => {
											addDeveloper();
											touchAutosave(event);
										}}
									>
										<Plus class="h-4 w-4" />
										{strings.admin.siteAddBtn}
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
												<Input
													bind:value={developer.name}
													placeholder={strings.admin.siteNamePlaceholder}
													maxlength={255}
												/>
												<Input
													bind:value={developer.role}
													placeholder={strings.admin.siteRolePlaceholder}
													maxlength={120}
												/>
												<Input
													bind:value={developer.userId}
													placeholder={strings.admin.siteUserIdOptionalPlaceholder}
													maxlength={255}
													class="sm:col-span-2"
												/>
											</div>
											<Switch
												bind:checked={developer.enabled}
												aria-label={strings.admin.siteShowDeveloperAria}
											/>
											<Button
												type="button"
												variant="ghost"
												size="icon"
												class="text-muted-foreground hover:text-destructive"
												onclick={(event) => {
													about.developers = about.developers.filter((_, i) => i !== index);
													touchAutosave(event);
												}}
												aria-label={strings.admin.siteDeleteDeveloperAria}
											>
												<Trash2 class="h-4 w-4" />
											</Button>
										</div>
										<div class="mt-3 space-y-3">
											<div class="space-y-1.5">
												<Label>{strings.admin.siteSocialLinksLabel}</Label>
												<SocialLinksEditor bind:links={developer.links} includeGithub />
											</div>
											<Textarea
												bind:value={developer.description}
												placeholder={strings.admin.siteDescPlaceholder}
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
											{strings.admin.siteShowLabel}
											<Switch
												bind:checked={support.boostyEnabled}
												aria-label={strings.admin.siteShowBoostyAria}
											/>
										</label>
									</div>
									<div class="grid gap-4 md:grid-cols-2">
										<div class="space-y-1.5 md:col-span-2">
											<Label for="boosty-url">{strings.admin.siteLinkFieldLabel}</Label>
											<Input
												id="boosty-url"
												type="url"
												bind:value={support.boostyUrl}
												maxlength={1024}
											/>
										</div>
										<div class="space-y-1.5">
											<Label for="boosty-title">{strings.admin.siteTitleFieldLabel}</Label>
											<Input id="boosty-title" bind:value={support.boostyTitle} maxlength={255} />
										</div>
										<div class="space-y-1.5">
											<Label for="boosty-desc">{strings.admin.siteDescPlaceholder}</Label>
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
													{strings.admin.siteTgWalletDesc}
												</p>
											</div>
										</div>
										<label class="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
											{strings.admin.siteShowLabel}
											<Switch
												bind:checked={support.telegramWalletEnabled}
												aria-label={strings.admin.siteShowTgWalletAria}
											/>
										</label>
									</div>
									<div class="grid gap-4 lg:grid-cols-[minmax(0,360px)_1fr]">
										<div>
											<button
												type="button"
												class="block w-full max-w-[20rem] text-left transition hover:brightness-105"
												onclick={openTelegramPreview}
												aria-label={strings.admin.siteOpenTgPreviewAria}
											>
												<TelegramWalletCard />
											</button>
											<p class="mt-2 max-w-[20rem] text-center text-[11px] text-muted-foreground">
												{strings.admin.siteClickCardPreviewHint}
											</p>
										</div>
										<div class="space-y-3">
											<div class="space-y-1.5">
												<Label for="telegram-wallet-address"
													>{strings.admin.siteWalletAddressLabel}</Label
												>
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
												<p class="text-sm font-semibold">{strings.admin.siteCryptoTitle}</p>
												<p class="text-xs text-muted-foreground">
													{strings.admin.siteCryptoDesc}
												</p>
											</div>
										</div>
										<Button
											type="button"
											variant="outline"
											size="sm"
											class="gap-1.5"
											onclick={(event) => {
												addWallet();
												touchAutosave(event);
											}}
										>
											<Plus class="h-4 w-4" />
											{strings.admin.siteAddWalletBtn}
										</Button>
									</div>

									{#if support.wallets.length === 0}
										<p class="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
											{strings.admin.siteNoWallets}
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
														<p class="text-sm font-semibold">
															{strings.admin.siteCryptoWalletTitle}
														</p>
														<p class="text-xs text-muted-foreground">
															{strings.admin.siteCryptoWalletDesc}
														</p>
													</div>
												</div>
												<div class="flex shrink-0 items-center gap-2">
													<label class="flex items-center gap-2 text-xs text-muted-foreground">
														{strings.admin.siteShowLabel}
														<Switch
															bind:checked={wallet.enabled}
															aria-label={strings.admin.siteShowWalletAria}
														/>
													</label>
													<Button
														type="button"
														variant="ghost"
														size="icon"
														class="text-muted-foreground hover:text-destructive"
														onclick={(event) => {
															support.wallets = support.wallets.filter((_, i) => i !== index);
															touchAutosave(event);
														}}
														aria-label={strings.admin.siteDeleteWalletAria}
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
														aria-label={strings.admin.siteOpenWalletPreviewAria}
													>
														<CryptoWalletCard {wallet} />
													</button>
												</div>
												<div class="space-y-3">
													<div class="space-y-1.5">
														<Label>{strings.admin.siteNetworkLabel}</Label>
														<CryptoNetworkSelect
															bind:value={wallet.network}
															onchange={(network) => updateWalletNetwork(wallet, network)}
														/>
													</div>
													<div class="space-y-1.5">
														<Label>{strings.admin.siteCoinsLabel}</Label>
														<CryptoCoinSelect
															bind:coins={wallet.coins}
															allowed={CRYPTO_NETWORK_COINS[wallet.network]}
														/>
													</div>
													<div class="space-y-1.5">
														<Label for="wallet-address-{index}"
															>{strings.admin.siteAddressLabel}</Label
														>
														<Input
															id="wallet-address-{index}"
															bind:value={wallet.address}
															maxlength={255}
														/>
													</div>
													<div class="grid grid-cols-3 gap-2">
														<label class="space-y-1 text-[11px] text-muted-foreground">
															<span>{strings.admin.siteColor1}</span>
															<span class="flex items-center gap-1.5">
																<input
																	type="color"
																	bind:value={wallet.colorFrom}
																	class="h-8 w-8 cursor-pointer rounded border border-border bg-transparent p-0.5"
																	aria-label={strings.admin.siteColor1Aria}
																/>
																<input
																	bind:value={wallet.colorFrom}
																	maxlength="7"
																	class="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 font-mono text-xs"
																/>
															</span>
														</label>
														<label class="space-y-1 text-[11px] text-muted-foreground">
															<span>{strings.admin.siteColor2}</span>
															<span class="flex items-center gap-1.5">
																<input
																	type="color"
																	bind:value={wallet.colorMid}
																	class="h-8 w-8 cursor-pointer rounded border border-border bg-transparent p-0.5"
																	aria-label={strings.admin.siteColor2Aria}
																/>
																<input
																	bind:value={wallet.colorMid}
																	maxlength="7"
																	class="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 font-mono text-xs"
																/>
															</span>
														</label>
														<label class="space-y-1 text-[11px] text-muted-foreground">
															<span>{strings.admin.siteColor3}</span>
															<span class="flex items-center gap-1.5">
																<input
																	type="color"
																	bind:value={wallet.colorTo}
																	class="h-8 w-8 cursor-pointer rounded border border-border bg-transparent p-0.5"
																	aria-label={strings.admin.siteColor3Aria}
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
												<p class="text-sm font-semibold">{strings.admin.siteCardTransferTitle}</p>
												<p class="text-xs text-muted-foreground">
													{strings.admin.siteCardTransferDesc}
												</p>
											</div>
										</div>
										<Button
											type="button"
											variant="outline"
											size="sm"
											class="gap-1.5"
											onclick={(event) => {
												addCard();
												touchAutosave(event);
											}}
										>
											<Plus class="h-4 w-4" />
											{strings.admin.siteAddCardBtn}
										</Button>
									</div>

									{#if support.cards.length === 0}
										<p class="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
											{strings.admin.siteNoCards}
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
														<p class="text-sm font-semibold">{strings.admin.siteBankCardTitle}</p>
														<p class="text-xs text-muted-foreground">
															{strings.admin.siteBankCardDesc}
														</p>
													</div>
												</div>
												<div class="flex shrink-0 items-center gap-2">
													<label class="flex items-center gap-2 text-xs text-muted-foreground">
														{strings.admin.siteShowLabel}
														<Switch
															bind:checked={card.enabled}
															aria-label={strings.admin.siteShowCardAria}
														/>
													</label>
													<Button
														type="button"
														variant="ghost"
														size="icon"
														class="text-muted-foreground hover:text-destructive"
														onclick={(event) => {
															support.cards = support.cards.filter((_, i) => i !== index);
															touchAutosave(event);
														}}
														aria-label={strings.admin.siteDeleteCardAria}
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
																placeholder={strings.admin.siteCardBrandPlaceholder}
																aria-label={strings.admin.siteCardBrandAria}
																maxlength={120}
																class="min-w-0 bg-transparent text-sm font-extrabold tracking-[0.12em] text-white outline-none placeholder:text-white/40"
															/>
															<CreditCard class="h-5 w-5 text-white/60" />
														</div>
														<div class="absolute inset-x-5 bottom-5">
															<input
																bind:value={card.label}
																placeholder={strings.admin.siteCardBankPlaceholder}
																aria-label={strings.admin.siteCardBankAria}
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
																aria-label={strings.admin.siteCardNumberAria}
																maxlength={64}
																class="mt-1 w-full bg-transparent font-mono text-lg tracking-[0.12em] text-white outline-none placeholder:text-white/35 sm:text-xl"
															/>
														</div>
													</div>
												</div>
												<div class="space-y-3">
													<div class="space-y-1.5">
														<Label for="card-pay-{index}" class="flex items-center gap-1.5">
															<Link2 class="h-3.5 w-3.5" />
															{strings.admin.siteCardPayUrlLabel}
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
															<span>{strings.admin.siteColor1}</span>
															<span class="flex items-center gap-1.5">
																<input
																	type="color"
																	bind:value={card.colorFrom}
																	class="h-8 w-8 cursor-pointer rounded border border-border bg-transparent p-0.5"
																	aria-label={strings.admin.siteColor1Aria}
																/>
																<input
																	bind:value={card.colorFrom}
																	maxlength="7"
																	class="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 font-mono text-xs"
																/>
															</span>
														</label>
														<label class="space-y-1 text-[11px] text-muted-foreground">
															<span>{strings.admin.siteColor2}</span>
															<span class="flex items-center gap-1.5">
																<input
																	type="color"
																	bind:value={card.colorMid}
																	class="h-8 w-8 cursor-pointer rounded border border-border bg-transparent p-0.5"
																	aria-label={strings.admin.siteColor2Aria}
																/>
																<input
																	bind:value={card.colorMid}
																	maxlength="7"
																	class="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 font-mono text-xs"
																/>
															</span>
														</label>
														<label class="space-y-1 text-[11px] text-muted-foreground">
															<span>{strings.admin.siteColor3}</span>
															<span class="flex items-center gap-1.5">
																<input
																	type="color"
																	bind:value={card.colorTo}
																	class="h-8 w-8 cursor-pointer rounded border border-border bg-transparent p-0.5"
																	aria-label={strings.admin.siteColor3Aria}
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
								<div class="flex flex-wrap items-end justify-between gap-3">
									<div>
										<h3 class="text-xl font-bold tracking-tight">
											{strings.admin.siteChannelsTitle}
										</h3>
										<p class="mt-1 text-xs text-muted-foreground">
											{strings.admin.siteChannelsDesc}
										</p>
									</div>
									<Button
										type="button"
										variant="outline"
										size="sm"
										class="gap-1.5"
										onclick={(event) => {
											addLink();
											touchAutosave(event);
										}}
									>
										<Plus class="h-4 w-4" />
										{strings.admin.siteAddChannelBtn}
									</Button>
								</div>

								<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" role="list">
									{#each community.links as link, index (index)}
										<div
											role="listitem"
											class="rounded-2xl border border-border/60 bg-card p-5 transition {linkDragIndex ===
											index
												? 'opacity-50'
												: ''} {linkDropIndex === index && linkDragIndex !== null
												? 'ring-2 ring-primary'
												: ''}"
											ondragover={(event) => overCard(event, index, 'link')}
											ondrop={(event) => dropCard(event, index, 'link')}
										>
											<div class="mb-3 flex items-start justify-between gap-3">
												<div
													class="flex h-11 w-11 items-center justify-center rounded-xl border border-border/60 bg-background shadow-sm"
												>
													<SocialIcon type={link.icon} size={22} />
												</div>
												<div class="flex items-center gap-1">
													<span
														class="cursor-grab rounded p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground active:cursor-grabbing"
														draggable="true"
														title={strings.admin.contentDragActionTitle}
														aria-hidden="true"
														ondragstart={(event) => startCardDrag(event, index, 'link')}
														ondragend={() => endCardDrag('link')}
													>
														<GripVertical class="h-4 w-4" />
													</span>
													<Switch
														bind:checked={link.enabled}
														aria-label={strings.admin.siteShowLinkAria}
													/>
													<Button
														type="button"
														variant="ghost"
														size="icon"
														class="text-muted-foreground hover:text-destructive"
														onclick={(event) => {
															community.links = community.links.filter((_, i) => i !== index);
															touchAutosave(event);
														}}
														aria-label={strings.admin.siteDeleteLinkAria}
													>
														<Trash2 class="h-4 w-4" />
													</Button>
												</div>
											</div>
											<Input
												bind:value={link.title}
												placeholder={strings.admin.siteTitlePlaceholder}
												maxlength={255}
												class="font-semibold"
											/>
											<Input
												bind:value={link.url}
												placeholder="https://..."
												maxlength={1024}
												class="mt-2 font-mono text-xs"
											/>
											<Textarea
												bind:value={link.description}
												placeholder={strings.admin.siteDescPlaceholder}
												rows={2}
												maxlength={1000}
												class="mt-2"
											/>
											<div class="mt-2">
												<SocialIconSelect
													bind:value={link.icon}
													types={['vk', 'telegram', 'discord', 'boosty', 'website']}
												/>
											</div>
										</div>
									{/each}
								</div>
							</div>

							<div class="rounded-2xl border border-border/60 bg-muted/20 p-6">
								<div class="mb-6 flex flex-wrap items-start justify-between gap-3">
									<div>
										<h3 class="text-xl font-bold tracking-tight">
											{strings.admin.siteWhySubscribeTitle}
										</h3>
										<p class="mt-1 text-xs text-muted-foreground">
											{strings.admin.siteWhySubscribeDesc}
										</p>
									</div>
									<Button
										type="button"
										variant="outline"
										size="sm"
										class="gap-1.5"
										onclick={(event) => {
											addBenefit();
											touchAutosave(event);
										}}
									>
										<Plus class="h-4 w-4" />
										{strings.admin.siteAddBenefitBtn}
									</Button>
								</div>

								<div class="grid grid-cols-1 gap-6 sm:grid-cols-3" role="list">
									{#each community.benefits as benefit, index (index)}
										{@const BenefitIcon = BENEFIT_ICONS[benefit.icon] ?? Sparkles}
										<div
											role="listitem"
											class="flex flex-col gap-3 rounded-xl transition {benefitDragIndex === index
												? 'opacity-50'
												: ''} {benefitDropIndex === index && benefitDragIndex !== null
												? 'ring-2 ring-primary'
												: ''}"
											ondragover={(event) => overCard(event, index, 'benefit')}
											ondrop={(event) => dropCard(event, index, 'benefit')}
										>
											<div class="flex items-start justify-between gap-2">
												<div
													class="flex h-12 w-12 items-center justify-center rounded-xl shadow-xs {BENEFIT_COLORS[
														benefit.icon
													] ?? 'bg-primary/10'}"
												>
													<BenefitIcon class="h-6 w-6" />
												</div>
												<div class="flex items-center gap-1">
													<span
														class="cursor-grab rounded p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground active:cursor-grabbing"
														draggable="true"
														title={strings.admin.contentDragActionTitle}
														aria-hidden="true"
														ondragstart={(event) => startCardDrag(event, index, 'benefit')}
														ondragend={() => endCardDrag('benefit')}
													>
														<GripVertical class="h-4 w-4" />
													</span>
													<Switch
														bind:checked={benefit.enabled}
														aria-label={strings.admin.siteShowBenefitAria}
													/>
													<Button
														type="button"
														variant="ghost"
														size="icon"
														class="text-muted-foreground hover:text-destructive"
														onclick={(event) => {
															community.benefits = community.benefits.filter((_, i) => i !== index);
															touchAutosave(event);
														}}
														aria-label={strings.admin.siteDeleteBenefitAria}
													>
														<Trash2 class="h-4 w-4" />
													</Button>
												</div>
											</div>
											<Input
												bind:value={benefit.title}
												placeholder={strings.admin.siteTitleFieldLabel}
												maxlength={255}
												class="font-semibold"
											/>
											<Textarea
												bind:value={benefit.description}
												placeholder={strings.admin.siteDescPlaceholder}
												rows={2}
												maxlength={1000}
											/>
											<div>
												<BenefitIconSelect bind:value={benefit.icon} />
											</div>
										</div>
									{/each}
								</div>
							</div>
						{/if}
						<AdminFormSaveBar
							dirty={pageDirty[currentTabKey]}
							pending={pagePending}
							justSaved={pageSaved}
						/>
					</form>
				{/key}
			</CardContent>
		</Card>
	{/if}

	{#if activePage === 'about'}
		<Card class="border-border/60">
			<CardHeader class="pb-3">
				<CardTitle class="flex items-center gap-2 text-base"
					><Languages class="h-4 w-4 text-primary" />
					{strings.admin.siteTranslatorsTitle}</CardTitle
				>
				<CardDescription class="mt-1 text-xs">{strings.admin.siteTranslatorsDesc}</CardDescription>
				<Button
					size="sm"
					variant="outline"
					class="mt-3 gap-1.5"
					onclick={() => (newTranslatorOpen = !newTranslatorOpen)}
				>
					<Plus class="h-4 w-4" />
					{newTranslatorOpen ? strings.admin.siteCollapseBtn : strings.admin.siteAddTranslatorBtn}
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
							<Label for="translator-name">{strings.admin.siteNamePlaceholder}</Label>
							<Input
								id="translator-name"
								name="name"
								placeholder={strings.admin.siteTranslatorNamePlaceholder}
								maxlength={255}
								required
							/>
						</div>
						<div class="space-y-1.5">
							<Label for="translator-role">{strings.admin.siteRolePlaceholder}</Label>
							<Input
								id="translator-role"
								name="role"
								placeholder={strings.admin.siteTranslatorRolePlaceholder}
								maxlength={120}
							/>
						</div>
						<div class="space-y-1.5">
							<Label for="translator-user-id">{strings.admin.siteUserIdLabel}</Label>
							<Input
								id="translator-user-id"
								name="userId"
								placeholder={strings.admin.siteOptionalPlaceholder}
								maxlength={255}
							/>
						</div>
						<input type="hidden" name="links" value={JSON.stringify(newTranslatorLinks)} />
						<input type="hidden" name="enabled" value={String(newTranslatorEnabled)} />
						<label class="flex items-center gap-2 text-xs text-muted-foreground md:col-span-2">
							{strings.admin.siteShowTranslatorAria}
							<Switch
								bind:checked={newTranslatorEnabled}
								aria-label={strings.admin.siteShowTranslatorAria}
							/>
						</label>
						<div class="space-y-1.5 md:col-span-2">
							<Label>{strings.admin.siteSocialLinksLabel}</Label>
							<SocialLinksEditor bind:links={newTranslatorLinks} />
						</div>
						<div class="space-y-1.5 md:col-span-2">
							<Label for="translator-description">{strings.admin.siteDescPlaceholder}</Label>
							<Textarea id="translator-description" name="description" rows={2} maxlength={2000} />
						</div>
						<div class="md:col-span-2">
							<Button type="submit" size="sm" class="gap-1.5">{strings.common.save}</Button>
						</div>
					</form>
				{/if}

				{#if data.translators.length === 0}
					<p class="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
						{strings.admin.siteNoTranslators}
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
											title={strings.admin.siteDeleteTranslatorTitle}
											aria-label={strings.admin.siteDeleteTranslatorTitle}
										>
											<Trash2 class="h-4 w-4" />
										</Button>
									</form>
								</div>
								<form
									method="POST"
									action="?/updateTranslator"
									use:enhance={() => {
										translatorPending[translator.id] = true;
										return async ({ update, result }) => {
											await preserveScroll(() => update({ reset: false, invalidateAll: false }));
											translatorPending[translator.id] = false;
											if (result.type === 'success') {
												translatorDirty[translator.id] = false;
												translatorSaved[translator.id] = true;
											}
										};
									}}
									use:dirtyForm={{
										onDirtyChange: (v) => {
											translatorDirty[translator.id] = v;
											if (v) translatorSaved[translator.id] = false;
										}
									}}
									class="mt-3 grid gap-3 border-t pt-3 md:grid-cols-2"
								>
									<input type="hidden" name="id" value={translator.id} />
									<div class="space-y-1.5">
										<Label for="edit-name-{translator.id}"
											>{strings.admin.siteNamePlaceholder}</Label
										>
										<Input
											id="edit-name-{translator.id}"
											name="name"
											bind:value={translatorDrafts[translator.id].name}
											maxlength={255}
											required
										/>
									</div>
									<div class="space-y-1.5">
										<Label for="edit-role-{translator.id}"
											>{strings.admin.siteRolePlaceholder}</Label
										>
										<Input
											id="edit-role-{translator.id}"
											name="role"
											bind:value={translatorDrafts[translator.id].role}
											maxlength={120}
										/>
									</div>
									<div class="space-y-1.5">
										<Label for="edit-user-{translator.id}">{strings.admin.siteUserIdLabel}</Label>
										<Input
											id="edit-user-{translator.id}"
											name="userId"
											bind:value={translatorDrafts[translator.id].userId}
											placeholder={strings.admin.siteOptionalPlaceholder}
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
										{strings.admin.siteShowTranslatorAria}
										<Switch
											bind:checked={translatorEnabledMap[translator.id]}
											aria-label={strings.admin.siteShowTranslatorAria}
										/>
									</label>
									<div class="space-y-1.5 md:col-span-2">
										<Label>{strings.admin.siteSocialLinksLabel}</Label>
										<SocialLinksEditor bind:links={translatorLinkMap[translator.id]} />
									</div>
									<div class="space-y-1.5 md:col-span-2">
										<Label for="edit-description-{translator.id}"
											>{strings.admin.siteDescPlaceholder}</Label
										>
										<Textarea
											id="edit-description-{translator.id}"
											name="description"
											bind:value={translatorDrafts[translator.id].description}
											rows={2}
											maxlength={2000}
										/>
									</div>
									<div class="md:col-span-2">
										<AdminFormSaveBar
											dirty={Boolean(translatorDirty[translator.id])}
											pending={Boolean(translatorPending[translator.id])}
											justSaved={Boolean(translatorSaved[translator.id])}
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

<ConfirmModal
	bind:open={orphanConfirmOpen}
	title={strings.admin.siteOrphansConfirmTitle}
	description={orphanReport
		? `${strings.admin.siteOrphansConfirmDescPrefix}${Math.min(orphanReport.totalCount, 500)}${strings.admin.siteOrphansConfirmDescMiddle}${orphanReport.totalCount}${strings.admin.siteOrphansConfirmDescSuffix}${formatBytes(orphanReport.totalBytes)}${strings.admin.siteOrphansConfirmDescEnd}`
		: ''}
	confirmLabel={strings.admin.siteOrphansConfirmBtn}
	cancelLabel={strings.common.cancel}
	destructive={true}
	confirming={orphanDeleting}
	onConfirm={() => void confirmDeleteR2Orphans()}
	onCancel={() => {
		if (!orphanDeleting) orphanConfirmOpen = false;
	}}
/>

<ConfirmModal
	bind:open={confirmTabSwitchOpen}
	title="Есть несохранённые изменения"
	description="Переключить вкладку без сохранения внесённых изменений?"
	confirmLabel="Переключить без сохранения"
	cancelLabel="Остаться на вкладке"
	destructive={true}
	onConfirm={() => {
		const target = pendingTabTarget;
		confirmTabSwitchOpen = false;
		pendingTabTarget = null;
		if (activePage === 'ads') adDirty = false;
		else if (activePage === 'about' || activePage === 'support' || activePage === 'community') {
			pageDirty[activePage] = false;
		}
		if (target) applySelectPage(target);
	}}
	onCancel={() => {
		confirmTabSwitchOpen = false;
		pendingTabTarget = null;
	}}
/>
