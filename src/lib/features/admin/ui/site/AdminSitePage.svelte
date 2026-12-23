<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { adminTitle } from '$lib/shared/constants';
	import { strings } from '$lib/shared/constants';
	import { adminStrings } from '$lib/shared/constants';
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { tick, untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import {
		autosave,
		autosaveEnhance,
		dirtyForm,
		notifyAutosave,
		type AutosaveStatus
	} from '$lib/shared/lib/actions/autosave';
	import AdminFormSaveBar from '$lib/features/admin/ui/AdminFormSaveBar.svelte';
	import AutosaveStatusPill from '$lib/features/admin/ui/AutosaveStatusPill.svelte';
	import { adminToast } from '$lib/features/admin/ui/toast.svelte';
	import { preserveScroll } from '$lib/shared/lib/utils';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Switch } from '$lib/shared/ui/switch';
	import { Label } from '$lib/shared/ui/label';
	import { Textarea } from '$lib/shared/ui/textarea';
	import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import SocialLinksEditor from '$lib/features/admin/ui/site/SocialLinksEditor.svelte';
	import SocialIconSelect from '$lib/features/admin/ui/site/SocialIconSelect.svelte';
	import BenefitIconSelect from '$lib/features/admin/ui/site/BenefitIconSelect.svelte';
	import CryptoNetworkSelect from '$lib/features/admin/ui/site/CryptoNetworkSelect.svelte';
	import CryptoCoinSelect from '$lib/features/admin/ui/site/CryptoCoinSelect.svelte';
	import { BoostyIcon } from '$lib/shared/ui/brand-icons';
	import { TelegramIcon } from '$lib/shared/ui/brand-icons';
	import TelegramWalletCard from '$lib/features/support/ui/TelegramWalletCard.svelte';
	import CryptoWalletCard from '$lib/features/support/ui/CryptoWalletCard.svelte';
	import BoostySupportModal from '$lib/features/support/ui/BoostySupportModal.svelte';
	import SupportCardModal from '$lib/features/support/ui/SupportCardModal.svelte';
	import {
		ArrowUpRight,
		Bell,
		ChevronDown,
		CloudDownload,
		Code,
		CreditCard,
		ExternalLink,
		Eye,
		Globe,
		GripVertical,
		Image as ImageIcon,
		Heart,
		Info,
		Radio,
		Languages,
		Link2,
		ListMusic,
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
	import { AD_PLACEMENT_IDS, AD_PLACEMENT_META, type AdSettings } from '$lib/entities/ad';
	import { resolveMediaUrl } from '$lib/shared/lib/utils';
	import { SocialIcon } from '$lib/shared/ui/common';
	import AdBannerEditor from '$lib/features/admin/ui/ads/AdBannerEditor.svelte';
	import AdScheduleEditor from '$lib/features/admin/ui/ads/AdScheduleEditor.svelte';
	import R2FilePicker from '$lib/features/admin/ui/content/R2FilePicker.svelte';
	import { ConfirmModal } from '$lib/shared/ui/overlay';
	import R2OrphanCleanupCard from '$lib/features/admin/ui/media/R2OrphanCleanupCard.svelte';
	import type { MediaLibraryFile } from '$lib/shared/types';
	import {
		DEFAULT_ABOUT_SECTION_ORDER,
		CRYPTO_NETWORK_COINS,
		CRYPTO_NETWORK_COLORS,
		formatCardNumber,
		type CryptoCoin
	} from '$lib/shared/types';
	import type {
		SiteAboutSection,
		SiteBenefit,
		SiteLink,
		SitePerson,
		SiteSocialLink,
		SiteSupportSettings
	} from '$lib/shared/types';
	import type { SubmitFunction } from '@sveltejs/kit';
	import type { AdminSitePageData as AdminSiteLoadData } from '$lib/server/admin-site-page';

	// `isFullAdmin` comes from the parent admin layout load.
	type AdminSitePageData = AdminSiteLoadData & { isFullAdmin: boolean };

	type PageKey = 'about' | 'support' | 'community' | 'ads' | 'settings';

	let { data }: { data: AdminSitePageData } = $props();

	const BENEFIT_ICONS = { bell: Bell, message: MessageCircle, sparkles: Sparkles };
	const BENEFIT_COLORS: Record<string, string> = {
		bell: 'bg-amber-500/10 text-amber-500',
		message: 'bg-emerald-500/10 text-emerald-500',
		sparkles: 'bg-violet-500/10 text-violet-500'
	};

	const pageTabs: Array<{ key: PageKey; label: string; icon: typeof Info }> = [
		{ key: 'about', label: adminStrings.siteTabAbout, icon: Info },
		{ key: 'support', label: adminStrings.siteTabSupport, icon: Heart },
		{ key: 'community', label: adminStrings.siteTabCommunity, icon: Users },
		{ key: 'ads', label: adminStrings.siteTabAds, icon: Megaphone },
		{ key: 'settings', label: adminStrings.siteTabSettings, icon: Settings }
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
	let adBaseline = $state<AdSettings>(untrack(() => structuredClone(data.adSettings)));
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
	let pageFormEl = $state<HTMLFormElement | null>(null);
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
	let hideChapterNavButtons = $state(untrack(() => data.featureSettings.hideChapterNavButtons));
	let playerSettingsStatus = $state<AutosaveStatus>('idle');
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
		network?: import('$lib/shared/types').CryptoNetwork;
	};
	let previewOpen = $state(false);
	let boostyPreviewOpen = $state(false);
	let preview = $state<PreviewData>({
		qrValue: '',
		copyValue: '',
		copyLabel: adminStrings.siteQrCopy,
		title: adminStrings.siteQrTitle,
		hint: adminStrings.siteQrHint,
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
		boostyCardLabel: '',
		broadcastBoostyEnabled: true,
		cards: [],
		broadcastCardsEnabled: true,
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
		developers: structuredClone(initialPages.about.data.developers ?? []) as SitePerson[],
		credits: structuredClone(initialPages.about.data.credits ?? []) as SitePerson[],
		sectionOrder: structuredClone(
			initialPages.about.data.sectionOrder ?? [...DEFAULT_ABOUT_SECTION_ORDER]
		) as SiteAboutSection[]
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

	type ContentPageKey = 'about' | 'support' | 'community';
	const isContentPage = (key: PageKey): key is ContentPageKey =>
		key === 'about' || key === 'support' || key === 'community';
	const pageStateSnapshot = (key: ContentPageKey): string =>
		JSON.stringify(key === 'about' ? about : key === 'support' ? support : community);
	let pageBaselines = $state<Record<ContentPageKey, string>>({
		about: pageStateSnapshot('about'),
		support: pageStateSnapshot('support'),
		community: pageStateSnapshot('community')
	});

	function resetCurrentPageEdits() {
		const key = activePage;
		if (!isContentPage(key)) return;
		const draft = JSON.parse(pageBaselines[key]) as Record<string, unknown>;
		if (key === 'about') Object.assign(about, draft);
		else if (key === 'support') Object.assign(support, draft);
		else Object.assign(community, draft);
		pageDirty[key] = false;
		pageSaved = false;
	}

	function rememberPageBaseline(key: ContentPageKey) {
		pageBaselines[key] = pageStateSnapshot(key);
	}

	function cancelAdEdits() {
		adSettings = structuredClone(adBaseline);
		adDirty = false;
		adSaved = false;
	}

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

	function openTelegramPreview() {
		preview = {
			qrValue: support.telegramWalletAddress,
			copyValue: support.telegramWalletAddress,
			copyLabel: adminStrings.siteCopyAddressLabel,
			title: 'Telegram',
			hint: adminStrings.siteCopyAddressHint,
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

	function openBoostyPreview() {
		boostyPreviewOpen = true;
	}

	function openCryptoPreview(wallet: (typeof support.wallets)[number]) {
		const palette = CRYPTO_NETWORK_COLORS[wallet.network];
		preview = {
			qrValue: wallet.address,
			copyValue: wallet.address,
			copyLabel: adminStrings.siteCopyAddressLabel,
			title: wallet.network,
			hint: adminStrings.siteCopyAddressShortHint,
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
			copyLabel: adminStrings.siteCopyCardLabel,
			title: card.label || adminStrings.siteBankCardFallbackTitle,
			hint: adminStrings.siteCopyCardHint,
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
				ctaLabel: adminStrings.siteBannerDefaultCta,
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

	type AboutBlockKey = SiteAboutSection;
	type AboutPersonKind = 'developer' | 'credit';
	let aboutBlockDragKey = $state<AboutBlockKey | null>(null);
	let aboutBlockDropKey = $state<AboutBlockKey | null>(null);
	let aboutPersonDrag = $state<{ kind: AboutPersonKind; index: number } | null>(null);
	let aboutPersonDropIndex = $state<number | null>(null);
	let translatorDragIndex = $state<number | null>(null);
	let translatorDropIndex = $state<number | null>(null);
	let translatorOrder = $state<string[]>(
		untrack(() => data.translators.map((translator) => translator.id))
	);
	let translatorOrderForm = $state<HTMLFormElement | null>(null);
	let translatorOrderPayload = $state('[]');
	let translatorOrderPending = $state(false);
	let translatorOrderPrevious: string[] | null = null;

	const orderedTranslators = $derived.by(() => {
		const byId = new Map(data.translators.map((translator) => [translator.id, translator]));
		const items = translatorOrder.flatMap((id) => {
			const translator = byId.get(id);
			return translator ? [translator] : [];
		});
		for (const translator of data.translators) {
			if (!translatorOrder.includes(translator.id)) items.push(translator);
		}
		return items;
	});

	$effect(() => {
		const ids = data.translators.map((translator) => translator.id);
		const known = new Set(ids);
		const next = translatorOrder.filter((id) => known.has(id));
		for (const id of ids) if (!next.includes(id)) next.push(id);
		if (
			next.length !== translatorOrder.length ||
			next.some((id, index) => id !== translatorOrder[index])
		) {
			translatorOrder = next;
		}
	});

	function startAboutBlockDrag(event: DragEvent, key: AboutBlockKey) {
		aboutBlockDragKey = key;
		aboutBlockDropKey = null;
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = 'move';
			event.dataTransfer.setData('text/plain', key);
		}
	}

	function overAboutBlock(event: DragEvent, key: AboutBlockKey) {
		if (!aboutBlockDragKey || aboutBlockDragKey === key) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
		aboutBlockDropKey = key;
	}

	function endAboutBlockDrag() {
		aboutBlockDragKey = null;
		aboutBlockDropKey = null;
	}

	function dropAboutBlock(event: DragEvent, key: AboutBlockKey) {
		if (!aboutBlockDragKey) return;
		event.preventDefault();
		const fromKey = aboutBlockDragKey;
		endAboutBlockDrag();
		if (fromKey === key) return;
		const order = [...about.sectionOrder];
		const fromIndex = order.indexOf(fromKey);
		const toIndex = order.indexOf(key);
		if (fromIndex === -1 || toIndex === -1) return;
		const [moved] = order.splice(fromIndex, 1);
		order.splice(Math.min(toIndex, order.length), 0, moved);
		about.sectionOrder = order;
		notifyAutosave(pageFormEl);
	}

	function startAboutPersonDrag(event: DragEvent, kind: AboutPersonKind, index: number) {
		aboutPersonDrag = { kind, index };
		aboutPersonDropIndex = null;
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = 'move';
			event.dataTransfer.setData('text/plain', String(index));
		}
	}

	function overAboutPerson(event: DragEvent, kind: AboutPersonKind, index: number) {
		if (!aboutPersonDrag || aboutPersonDrag.kind !== kind) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
		aboutPersonDropIndex = index;
	}

	function endAboutPersonDrag() {
		aboutPersonDrag = null;
		aboutPersonDropIndex = null;
	}

	function dropAboutPerson(event: DragEvent, kind: AboutPersonKind, index: number) {
		event.preventDefault();
		const drag = aboutPersonDrag;
		endAboutPersonDrag();
		if (!drag || drag.kind !== kind || drag.index === index) return;
		const items = kind === 'developer' ? [...about.developers] : [...about.credits];
		const [moved] = items.splice(drag.index, 1);
		if (!moved) return;
		items.splice(Math.min(index, items.length), 0, moved);
		if (kind === 'developer') about.developers = items;
		else about.credits = items;
		notifyAutosave(pageFormEl);
	}

	function startTranslatorDrag(event: DragEvent, index: number) {
		if (translatorOrderPending) {
			event.preventDefault();
			return;
		}
		translatorDragIndex = index;
		translatorDropIndex = null;
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = 'move';
			event.dataTransfer.setData('text/plain', String(index));
		}
	}

	function overTranslatorCard(event: DragEvent, index: number) {
		if (translatorDragIndex === null) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
		translatorDropIndex = index;
	}

	function endTranslatorDrag() {
		translatorDragIndex = null;
		translatorDropIndex = null;
	}

	function dropTranslatorCard(event: DragEvent, index: number) {
		event.preventDefault();
		const from = translatorDragIndex;
		endTranslatorDrag();
		if (from === null || from === index || translatorOrderPending) return;
		const ids = orderedTranslators.map((translator) => translator.id);
		const [moved] = ids.splice(from, 1);
		if (!moved) return;
		ids.splice(Math.min(index, ids.length), 0, moved);
		translatorOrderPrevious = [...translatorOrder];
		translatorOrder = ids;
		translatorOrderPayload = JSON.stringify(ids);
		translatorOrderPending = true;
		void tick().then(() => {
			if (translatorOrderForm) translatorOrderForm.requestSubmit();
			else {
				translatorOrderPending = false;
				translatorOrderPrevious = null;
			}
		});
	}

	const reorderTranslatorsEnhance: SubmitFunction = () => {
		return async ({ result, update }) => {
			translatorOrderPending = false;
			if (result.type === 'success') {
				translatorOrderPrevious = null;
				adminToast.success(adminStrings.siteTranslatorOrderSaved);
			} else {
				if (translatorOrderPrevious) translatorOrder = [...translatorOrderPrevious];
				translatorOrderPrevious = null;
				const failure =
					result.type === 'failure' ? (result.data as { error?: string } | undefined) : undefined;
				adminToast.error(failure?.error ?? adminStrings.siteTranslatorOrderError);
			}
			await update({ reset: false, invalidateAll: false });
		};
	};

	function addDeveloper() {
		about.developers = [
			...about.developers,
			{ enabled: true, userId: '', name: '', role: '', description: '', links: [] }
		];
	}

	function addCredit() {
		about.credits = [
			...about.credits,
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
			network: import('$lib/shared/types').CryptoNetwork;
			coins: import('$lib/shared/types').CryptoCoin[];
		},
		network: import('$lib/shared/types').CryptoNetwork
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
				developers: about.developers,
				credits: about.credits,
				sectionOrder: about.sectionOrder
			});
		}
		if (activePage === 'support') {
			return JSON.stringify({
				support: {
					boostyEnabled: support.boostyEnabled,
					boostyUrl: support.boostyUrl,
					boostyTitle: support.boostyTitle,
					boostyDescription: support.boostyDescription,
					boostyCardLabel: support.boostyCardLabel,
					broadcastBoostyEnabled: support.broadcastBoostyEnabled,
					cards: support.cards,
					broadcastCardsEnabled: support.broadcastCardsEnabled,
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
	<title>{adminTitle(adminStrings.siteTitle)}</title>
</svelte:head>

<div class="space-y-6">
	<header>
		<div class="flex items-center gap-2">
			<Globe class="h-5 w-5 text-primary" />
			<h1 class="text-2xl font-bold tracking-tight">{adminStrings.siteTitle}</h1>
		</div>
		<p class="mt-1 max-w-2xl text-sm text-muted-foreground">
			{adminStrings.siteSubtitle}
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
				{adminStrings.siteOpenPageLink}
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
						adBaseline = structuredClone(adSettings);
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
			<div class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
				<div class="space-y-6">
					<Card class="border-border/60">
						<CardHeader class="pb-3">
							<h2 class="flex items-center gap-2 text-base leading-normal font-medium">
								<Megaphone class="h-4 w-4 text-primary" />
								{adminStrings.siteAdsModuleTitle}
							</h2>
							<CardDescription class="mt-1 text-xs">
								{adminStrings.siteAdsModuleDesc}
							</CardDescription>
						</CardHeader>
						<CardContent class="space-y-3">
							<div
								class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
							>
								<div>
									<p class="text-sm font-semibold">{adminStrings.siteAdsEnableLabel}</p>
									<p class="text-xs text-muted-foreground">
										{adminStrings.siteAdsEnableDesc}
									</p>
								</div>
								<Switch
									bind:checked={adSettings.adsEnabled}
									aria-label={adminStrings.siteAdsEnableLabel}
								/>
							</div>
							<div
								class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
							>
								<div>
									<p class="text-sm font-semibold">{adminStrings.siteAdsHideForSubsLabel}</p>
									<p class="text-xs text-muted-foreground">
										{adminStrings.siteAdsHideForSubsDesc}
									</p>
								</div>
								<Switch
									bind:checked={adSettings.hideForSubscribers}
									aria-label={adminStrings.siteAdsHideForSubsLabel}
								/>
							</div>
						</CardContent>
					</Card>

					<Card class="border-border/60">
						<CardHeader class="pb-3">
							<h2 class="text-base leading-normal font-medium">
								{adminStrings.siteAdsBlocksTitle}
							</h2>
							<CardDescription class="mt-1 text-xs">
								{adminStrings.siteAdsBlocksDesc}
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
											{adminStrings.siteAdsSlotActive}
											<Switch
												bind:checked={slot.enabled}
												aria-label={`${adminStrings.siteAdsSlotAriaPrefix}${meta.label}`}
											/>
										</label>
									</div>

									<div class="grid gap-3 sm:grid-cols-3">
										<div class="space-y-1">
											<Label for="ad-provider-{placementId}" class="text-xs"
												>{adminStrings.siteAdsProviderLabel}</Label
											>
											<select
												id="ad-provider-{placementId}"
												bind:value={slot.provider}
												class="h-9 w-full rounded-md border border-input bg-background px-2 text-xs outline-none focus:border-primary"
											>
												<option value="custom">{adminStrings.siteAdsProviderCustom}</option>
												<option value="yandex_rtb">{adminStrings.siteAdsProviderYandex}</option>
												<option value="external_iframe">{adminStrings.siteAdsProviderIframe}</option
												>
											</select>
										</div>
										<div class="space-y-1">
											<Label for="ad-height-{placementId}" class="text-xs"
												>{adminStrings.siteAdsBlockHeightLabel}</Label
											>
											<Input
												id="ad-height-{placementId}"
												type="number"
												min={60}
												max={420}
												bind:value={slot.heightPx}
												class="font-mono text-xs"
											/>
										</div>
										{#if slot.provider === 'yandex_rtb'}
											<div class="space-y-1">
												<Label for="ad-yandex-{placementId}" class="text-xs"
													>{adminStrings.siteAdsRtbBlockIdLabel}</Label
												>
												<Input
													id="ad-yandex-{placementId}"
													bind:value={slot.yandexBlockId}
													placeholder="R-A-123456-1"
													maxlength={64}
													class="font-mono text-xs"
												/>
											</div>
										{:else if slot.provider === 'external_iframe'}
											<div class="space-y-1">
												<Label for="ad-iframe-{placementId}" class="text-xs"
													>{adminStrings.siteAdsIframeUrlLabel}</Label
												>
												<Input
													id="ad-iframe-{placementId}"
													bind:value={slot.iframeUrl}
													placeholder="https://partner.example.com/banner"
													maxlength={1024}
													class="text-xs"
												/>
											</div>
										{:else}
											<div class="flex items-end pb-2 text-xs text-muted-foreground">
												{adminStrings.siteAdsCustomBannersHint}
											</div>
										{/if}
									</div>

									<AdScheduleEditor
										bind:schedule={slot.schedule}
										label={adminStrings.siteAdsBlockScheduleLabel}
									/>
								</div>
							{/each}
						</CardContent>
					</Card>

					<Card class="border-border/60">
						<CardHeader class="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
							<div>
								<h2 class="text-base leading-normal font-medium">
									{adminStrings.siteAdsCustomBannersTitle} ({adSettings.banners.length})
								</h2>
								<CardDescription class="mt-1 text-xs">
									{adminStrings.siteAdsCustomBannersDesc}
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
								{adminStrings.siteAdsAddBannerBtn}
							</Button>
						</CardHeader>
						<CardContent class="space-y-3">
							{#if adSettings.banners.length === 0}
								<p
									class="rounded-lg border border-dashed p-5 text-center text-xs text-muted-foreground"
								>
									{adminStrings.siteAdsNoBanners}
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
												{banner.title || adminStrings.siteAdsUntitledBanner}
											</p>
											<p class="truncate text-xs text-muted-foreground">
												{banner.placement === 'all'
													? adminStrings.siteAdsAllBlocks
													: AD_PLACEMENT_META[banner.placement].label}
												{adminStrings.siteAdsWeightPrefix}{banner.weight}
											</p>
										</div>
										<div class="flex items-center gap-2">
											<label class="flex items-center gap-2 text-xs text-muted-foreground">
												{adminStrings.siteAdsBannerEnabled}
												<Switch
													bind:checked={banner.enabled}
													aria-label={adminStrings.siteAdsEnableBannerAria}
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
												aria-label={adminStrings.siteAdsDeleteBannerAria}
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
							<h2 class="text-base leading-normal font-medium">
								{adminStrings.siteAdsBannerEditorTitle}
							</h2>
							<CardDescription class="mt-1 text-xs">
								{adminStrings.siteAdsBannerEditorDesc}
							</CardDescription>
						</CardHeader>
						<CardContent>
							{#if selectedBanner}
								<div class="space-y-4">
									<div>
										<p class="mb-1.5 text-xs font-medium">{adminStrings.siteAdsWhereShowLabel}</p>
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
												{adminStrings.siteAdsPlacementAll}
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
														? adminStrings.siteAdsPlacementCatalog
														: pid === 'book_below_volumes'
															? adminStrings.siteAdsPlacementBook
															: adminStrings.siteAdsPlacementVolume}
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
											{adminStrings.siteAdsRotationWeightLabel}
											<span class="font-mono text-foreground">{selectedBanner.weight}</span>
										</span>
										<input
											type="range"
											min="1"
											max="100"
											bind:value={selectedBanner.weight}
											class="w-full accent-primary"
											aria-label={adminStrings.siteAdsRotationWeightAria}
										/>
									</label>

									<div
										class="flex items-center justify-between rounded-lg border bg-muted/20 px-3 py-2"
									>
										<span class="text-xs text-muted-foreground"
											>{adminStrings.siteAdsSelectedBannerEnabled}</span
										>
										<Switch
											bind:checked={selectedBanner.enabled}
											aria-label={adminStrings.siteAdsSelectedBannerAria}
										/>
									</div>
								</div>
							{:else}
								<p
									class="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground"
								>
									{adminStrings.siteAdsSelectBannerHint}
								</p>
							{/if}
						</CardContent>
					</Card>
					<p class="text-[11px] text-muted-foreground">
						{adminStrings.siteAdsSidebarNote}
					</p>
				</aside>
			</div>

			<R2FilePicker bind:open={pickerOpen} type={pickerType} onSelect={handleMediaSelect} />
			<AdminFormSaveBar
				dirty={adDirty}
				pending={adPending}
				justSaved={adSaved}
				sticky
				hideWhenClean
				onCancel={cancelAdEdits}
			/>
		</form>
	{/if}

	{#if activePage === 'settings'}
		<Card class="border-border/60">
			<CardHeader class="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
				<div>
					<CardTitle class="flex items-center gap-2 text-base">
						<ListMusic class="h-4 w-4 text-primary" />
						{adminStrings.sitePlayerTitle}
					</CardTitle>
					<CardDescription class="mt-1 text-xs">
						{adminStrings.sitePlayerDesc}
					</CardDescription>
				</div>
				<AutosaveStatusPill status={playerSettingsStatus} />
			</CardHeader>
			<CardContent>
				<form
					method="POST"
					action="?/saveFeatureSettings"
					use:enhance={autosaveEnhance()}
					use:autosave={{
						delay: 700,
						onStatusChange: (status) => {
							playerSettingsStatus = status;
						}
					}}
					class="space-y-4"
				>
					<input type="hidden" name="hideChapterNavButtons" value={String(hideChapterNavButtons)} />
					<div
						class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
					>
						<div>
							<p class="text-sm font-semibold">
								{adminStrings.sitePlayerHideChapterNavLabel}
							</p>
							<p class="text-xs text-muted-foreground">
								{adminStrings.sitePlayerHideChapterNavDesc}
							</p>
						</div>
						<Switch
							bind:checked={hideChapterNavButtons}
							aria-label={adminStrings.sitePlayerHideChapterNavLabel}
						/>
					</div>
				</form>
			</CardContent>
		</Card>

		<Card class="border-border/60">
			<CardHeader class="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
				<div>
					<CardTitle class="flex items-center gap-2 text-base">
						<CloudDownload class="h-4 w-4 text-primary" />
						{adminStrings.siteOfflineTitle}
					</CardTitle>
					<CardDescription class="mt-1 text-xs">
						{adminStrings.siteOfflineDesc}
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
							<p class="text-sm font-semibold">{adminStrings.siteOfflineWarmAllLabel}</p>
							<p class="text-xs text-muted-foreground">
								{adminStrings.siteOfflineWarmAllDesc}
							</p>
						</div>
						<Switch
							bind:checked={offlineWarmAll}
							aria-label={adminStrings.siteOfflineWarmAllLabel}
						/>
					</div>
				</form>
			</CardContent>
		</Card>

		<Card class="border-border/60">
			<CardHeader class="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
				<div>
					<CardTitle class="text-base">Таймкоды сообщества</CardTitle>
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
							<p id="timecode-access-mode-label" class="text-sm font-semibold">Доступ участников</p>
							<p class="text-xs text-muted-foreground">
								«Все авторизованные» — кроме чёрного списка. «Белый список» — только выбранные
								пользователи и админы.
							</p>
						</div>
						<select
							aria-labelledby="timecode-access-mode-label"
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
						{adminStrings.siteDonorsTitle}
					</CardTitle>
					<CardDescription class="mt-1 text-xs">
						{adminStrings.siteDonorsDesc}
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
						{adminStrings.siteDonorsOpenLink}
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
							<p class="text-sm font-semibold">{adminStrings.siteDonorsShowPageLabel}</p>
							<p class="text-xs text-muted-foreground">
								{adminStrings.siteDonorsShowPageDesc}
							</p>
						</div>
						<Switch
							bind:checked={donorsPageEnabled}
							aria-label={adminStrings.siteDonorsShowPageLabel}
						/>
					</div>
					<div
						class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
					>
						<div>
							<p class="text-sm font-semibold">{adminStrings.siteDonorsUnlimitedLabel}</p>
							<p class="text-xs text-muted-foreground">
								{adminStrings.siteDonorsUnlimitedDesc}
							</p>
						</div>
						<Switch
							bind:checked={donorsLeaderboardUnlimited}
							aria-label={adminStrings.siteDonorsUnlimitedLabel}
						/>
					</div>
					<div
						class="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
					>
						<div>
							<p id="donors-limit-label" class="text-sm font-semibold">
								{adminStrings.siteDonorsLimitLabel}
							</p>
							<p class="text-xs text-muted-foreground">
								{adminStrings.siteDonorsLimitDesc}
							</p>
						</div>
						<Input
							aria-labelledby="donors-limit-label"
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
						{adminStrings.siteFeedbackTitle}
					</CardTitle>
					<CardDescription class="mt-1 text-xs">
						{adminStrings.siteFeedbackDesc}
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
						<Label for="feedback-url">{adminStrings.siteFeedbackUrlLabel}</Label>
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
			<R2OrphanCleanupCard defaultScope="user_uploads" allowScopeSwitch={true} />
		{/if}
	{:else if activePage === 'about' || activePage === 'support' || activePage === 'community'}
		<Card class="border-border/60">
			<CardHeader class="pb-3">
				<CardTitle class="text-base"
					>{pageTabs.find((tab) => tab.key === activePage)?.label}</CardTitle
				>
				<CardDescription class="mt-1 text-xs">
					{adminStrings.sitePageDesc}
				</CardDescription>
			</CardHeader>
			<CardContent>
				{#key activePage}
					{@const currentTabKey = activePage}
					<div class="flex flex-col gap-4">
						<form
							id="site-page-form"
							bind:this={pageFormEl}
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
										if (isContentPage(currentTabKey)) rememberPageBaseline(currentTabKey);
									}
								};
							}}
							use:dirtyForm={{
								onDirtyChange: (v) => {
									pageDirty[currentTabKey] = v;
									if (v) pageSaved = false;
								}
							}}
							class="contents"
						>
							<input type="hidden" name="key" value={activePage} />
							<input type="hidden" name="data" value={pageDataJson()} />
							<div class="rounded-xl border bg-muted/20 p-4">
								<div class="mb-3 flex items-center gap-2">
									<Info class="h-4 w-4 text-primary" />
									<p class="text-sm font-semibold">{adminStrings.siteMainSectionTitle}</p>
								</div>
								<div class="grid gap-4 md:grid-cols-2">
									<div class="space-y-1.5 md:col-span-2">
										<Label for="site-title">{adminStrings.siteTitleFieldLabel}</Label>
										<Input
											id="site-title"
											name="title"
											bind:value={currentPage.title}
											maxlength={255}
											required
										/>
									</div>
									<div class="space-y-1.5 md:col-span-2">
										<Label for="site-intro">{adminStrings.siteIntroFieldLabel}</Label>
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
											<Label for="site-content">{adminStrings.siteExtraTextFieldLabel}</Label>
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
												{adminStrings.siteAuthorTitle}
											</p>
											<p class="text-xs text-muted-foreground">
												{adminStrings.siteAuthorCardDesc}
											</p>
										</div>
										<label class="flex items-center gap-2 text-xs text-muted-foreground">
											{adminStrings.siteShowLabel}
											<Switch
												bind:checked={about.authorEnabled}
												aria-label={adminStrings.siteShowAuthorAria}
											/>
										</label>
									</div>
									<div class="grid gap-4 md:grid-cols-2">
										<div class="space-y-1.5">
											<Label for="author-name">{adminStrings.siteAuthorNameLabel}</Label>
											<Input id="author-name" bind:value={about.authorName} maxlength={255} />
										</div>
										<div class="space-y-1.5">
											<Label for="author-logo">{adminStrings.siteAuthorLogoLabel}</Label>
											<Input id="author-logo" bind:value={about.authorLogoUrl} maxlength={1024} />
										</div>
										<div class="space-y-1.5 md:col-span-2">
											<Label for="site-content">{adminStrings.siteAuthorDescLabel}</Label>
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

								<div class="flex items-center gap-1.5 text-[11px] text-muted-foreground">
									<GripVertical class="h-3.5 w-3.5 shrink-0" />
									{adminStrings.siteAboutOrderHint}
								</div>

								<section
									class="rounded-2xl border border-border/60 bg-muted/20 p-4 transition {aboutBlockDragKey ===
									'developers'
										? 'opacity-60'
										: ''} {aboutBlockDropKey === 'developers' &&
									aboutBlockDragKey &&
									aboutBlockDragKey !== 'developers'
										? 'ring-2 ring-primary ring-offset-2'
										: ''}"
									aria-label={adminStrings.siteDevelopersTitle}
									style:order={about.sectionOrder.indexOf('developers') + 1}
									ondragover={(event) => overAboutBlock(event, 'developers')}
									ondrop={(event) => dropAboutBlock(event, 'developers')}
								>
									<div class="mb-3 flex flex-wrap items-center justify-between gap-3">
										<div class="flex min-w-0 items-center gap-2">
											<span
												class="cursor-grab rounded p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground active:cursor-grabbing"
												draggable="true"
												title={adminStrings.contentDragActionTitle}
												aria-hidden="true"
												ondragstart={(event) => startAboutBlockDrag(event, 'developers')}
												ondragend={endAboutBlockDrag}
											>
												<GripVertical class="h-4 w-4" />
											</span>
											<div>
												<h2 class="flex items-center gap-1.5 text-sm font-semibold">
													<Code class="h-4 w-4 text-primary" />
													{adminStrings.siteDevelopersTitle}
												</h2>
												<p class="text-xs text-muted-foreground">
													{adminStrings.siteDevelopersDesc}
												</p>
											</div>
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
											{adminStrings.siteAddBtn}
										</Button>
									</div>
									{#if about.developers.length === 0}
										<p class="rounded-xl border border-dashed p-4 text-xs text-muted-foreground">
											{adminStrings.siteNoPeople}
										</p>
									{:else}
										<div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" role="list">
											{#each about.developers as developer, index (index)}
												<div
													role="listitem"
													class="rounded-xl border border-border/60 bg-card p-3 transition {aboutPersonDrag?.kind ===
														'developer' && aboutPersonDrag.index === index
														? 'opacity-50'
														: ''} {aboutPersonDropIndex === index &&
													aboutPersonDrag?.kind === 'developer'
														? 'ring-2 ring-primary ring-offset-2'
														: ''}"
													ondragover={(event) => overAboutPerson(event, 'developer', index)}
													ondrop={(event) => dropAboutPerson(event, 'developer', index)}
												>
													<div class="mb-2 flex items-start justify-between gap-2">
														<div
															class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-extrabold text-primary"
														>
															{developer.name.charAt(0).toUpperCase() || '?'}
														</div>
														<div class="flex items-center gap-0.5">
															<span
																class="cursor-grab rounded p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground active:cursor-grabbing"
																draggable="true"
																title={adminStrings.contentDragActionTitle}
																aria-hidden="true"
																ondragstart={(event) =>
																	startAboutPersonDrag(event, 'developer', index)}
																ondragend={endAboutPersonDrag}
															>
																<GripVertical class="h-4 w-4" />
															</span>
															<Switch
																bind:checked={developer.enabled}
																aria-label={adminStrings.siteShowDeveloperAria}
															/>
															<Button
																type="button"
																variant="ghost"
																size="icon-xs"
																class="text-muted-foreground hover:text-destructive"
																onclick={() => {
																	about.developers = about.developers.filter((_, i) => i !== index);
																	notifyAutosave(pageFormEl);
																}}
																aria-label={adminStrings.siteDeleteDeveloperAria}
															>
																<Trash2 class="h-3.5 w-3.5" />
															</Button>
														</div>
													</div>
													<div class="space-y-1.5">
														<Input
															bind:value={developer.name}
															placeholder={adminStrings.siteNamePlaceholder}
															aria-label={adminStrings.siteNamePlaceholder}
															maxlength={255}
															class="h-8 text-xs font-semibold"
														/>
														<Input
															bind:value={developer.role}
															placeholder={adminStrings.siteRolePlaceholder}
															aria-label={adminStrings.siteRolePlaceholder}
															maxlength={120}
															class="h-8 text-xs"
														/>
													</div>
													<details
														class="group mt-2 rounded-lg border border-border/50 bg-muted/20 px-2 py-1.5"
													>
														<summary
															class="flex cursor-pointer list-none items-center justify-between gap-2 text-[11px] text-muted-foreground [&::-webkit-details-marker]:hidden"
														>
															{adminStrings.sitePersonDetailsSummary}
															<ChevronDown
																class="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-180"
															/>
														</summary>
														<div class="mt-2 space-y-2">
															<Input
																bind:value={developer.userId}
																placeholder={adminStrings.siteUserIdOptionalPlaceholder}
																aria-label={adminStrings.siteUserIdOptionalPlaceholder}
																maxlength={255}
																class="h-8 text-xs"
															/>
															<div class="space-y-1">
																<Label class="text-[11px]"
																	>{adminStrings.siteSocialLinksLabel}</Label
																>
																<SocialLinksEditor bind:links={developer.links} includeGithub />
															</div>
															<Textarea
																bind:value={developer.description}
																placeholder={adminStrings.siteDescPlaceholder}
																rows={2}
																maxlength={2000}
																class="text-xs"
															/>
														</div>
													</details>
												</div>
											{/each}
										</div>
									{/if}
								</section>

								<section
									class="rounded-2xl border border-border/60 bg-muted/20 p-4 transition {aboutBlockDragKey ===
									'credits'
										? 'opacity-60'
										: ''} {aboutBlockDropKey === 'credits' &&
									aboutBlockDragKey &&
									aboutBlockDragKey !== 'credits'
										? 'ring-2 ring-primary ring-offset-2'
										: ''}"
									aria-label={adminStrings.siteCreditsTitle}
									style:order={about.sectionOrder.indexOf('credits') + 1}
									ondragover={(event) => overAboutBlock(event, 'credits')}
									ondrop={(event) => dropAboutBlock(event, 'credits')}
								>
									<div class="mb-3 flex flex-wrap items-center justify-between gap-3">
										<div class="flex min-w-0 items-center gap-2">
											<span
												class="cursor-grab rounded p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground active:cursor-grabbing"
												draggable="true"
												title={adminStrings.contentDragActionTitle}
												aria-hidden="true"
												ondragstart={(event) => startAboutBlockDrag(event, 'credits')}
												ondragend={endAboutBlockDrag}
											>
												<GripVertical class="h-4 w-4" />
											</span>
											<div>
												<h2 class="flex items-center gap-1.5 text-sm font-semibold">
													<Heart class="h-4 w-4 text-primary" />
													{adminStrings.siteCreditsTitle}
												</h2>
												<p class="text-xs text-muted-foreground">{adminStrings.siteCreditsDesc}</p>
											</div>
										</div>
										<Button
											type="button"
											variant="outline"
											size="sm"
											class="gap-1.5"
											onclick={(event) => {
												addCredit();
												touchAutosave(event);
											}}
										>
											<Plus class="h-4 w-4" />
											{adminStrings.siteAddBtn}
										</Button>
									</div>
									{#if about.credits.length === 0}
										<p class="rounded-xl border border-dashed p-4 text-xs text-muted-foreground">
											{adminStrings.siteNoPeople}
										</p>
									{:else}
										<div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" role="list">
											{#each about.credits as credit, index (index)}
												<div
													role="listitem"
													class="rounded-xl border border-border/60 bg-card p-3 transition {aboutPersonDrag?.kind ===
														'credit' && aboutPersonDrag.index === index
														? 'opacity-50'
														: ''} {aboutPersonDropIndex === index &&
													aboutPersonDrag?.kind === 'credit'
														? 'ring-2 ring-primary ring-offset-2'
														: ''}"
													ondragover={(event) => overAboutPerson(event, 'credit', index)}
													ondrop={(event) => dropAboutPerson(event, 'credit', index)}
												>
													<div class="mb-2 flex items-start justify-between gap-2">
														<div
															class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-extrabold text-primary"
														>
															{credit.name.charAt(0).toUpperCase() || '?'}
														</div>
														<div class="flex items-center gap-0.5">
															<span
																class="cursor-grab rounded p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground active:cursor-grabbing"
																draggable="true"
																title={adminStrings.contentDragActionTitle}
																aria-hidden="true"
																ondragstart={(event) =>
																	startAboutPersonDrag(event, 'credit', index)}
																ondragend={endAboutPersonDrag}
															>
																<GripVertical class="h-4 w-4" />
															</span>
															<Switch
																bind:checked={credit.enabled}
																aria-label={adminStrings.siteShowCreditAria}
															/>
															<Button
																type="button"
																variant="ghost"
																size="icon-xs"
																class="text-muted-foreground hover:text-destructive"
																onclick={() => {
																	about.credits = about.credits.filter((_, i) => i !== index);
																	notifyAutosave(pageFormEl);
																}}
																aria-label={adminStrings.siteDeleteCreditAria}
															>
																<Trash2 class="h-3.5 w-3.5" />
															</Button>
														</div>
													</div>
													<div class="space-y-1.5">
														<Input
															bind:value={credit.name}
															placeholder={adminStrings.siteNamePlaceholder}
															aria-label={adminStrings.siteNamePlaceholder}
															maxlength={255}
															class="h-8 text-xs font-semibold"
														/>
														<Input
															bind:value={credit.role}
															placeholder={adminStrings.siteRolePlaceholder}
															aria-label={adminStrings.siteRolePlaceholder}
															maxlength={120}
															class="h-8 text-xs"
														/>
													</div>
													<details
														class="group mt-2 rounded-lg border border-border/50 bg-muted/20 px-2 py-1.5"
													>
														<summary
															class="flex cursor-pointer list-none items-center justify-between gap-2 text-[11px] text-muted-foreground [&::-webkit-details-marker]:hidden"
														>
															{adminStrings.sitePersonDetailsSummary}
															<ChevronDown
																class="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-180"
															/>
														</summary>
														<div class="mt-2 space-y-2">
															<Input
																bind:value={credit.userId}
																placeholder={adminStrings.siteUserIdOptionalPlaceholder}
																aria-label={adminStrings.siteUserIdOptionalPlaceholder}
																maxlength={255}
																class="h-8 text-xs"
															/>
															<div class="space-y-1">
																<Label class="text-[11px]"
																	>{adminStrings.siteSocialLinksLabel}</Label
																>
																<SocialLinksEditor bind:links={credit.links} includeGithub />
															</div>
															<Textarea
																bind:value={credit.description}
																placeholder={adminStrings.siteDescPlaceholder}
																rows={2}
																maxlength={2000}
																class="text-xs"
															/>
														</div>
													</details>
												</div>
											{/each}
										</div>
									{/if}
								</section>
							{:else if activePage === 'support'}
								<div class="space-y-4">
									<div class="rounded-2xl border bg-card p-4">
										<div
											class="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
										>
											<div class="flex min-w-0 items-start gap-2">
												<span
													class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-orange-500/10 text-orange-500"
												>
													<BoostyIcon size={16} />
												</span>
												<div>
													<p class="text-sm font-semibold">Boosty</p>
													<p class="text-xs text-muted-foreground">{adminStrings.siteBoostyDesc}</p>
												</div>
											</div>
											<div
												class="flex flex-col items-start gap-2 sm:shrink-0 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end sm:gap-x-4"
											>
												<label class="flex items-center gap-2 text-xs text-muted-foreground">
													{adminStrings.siteShowLabel}
													<Switch
														bind:checked={support.boostyEnabled}
														aria-label={adminStrings.siteShowBoostyAria}
													/>
												</label>
												<label class="flex items-center gap-2 text-xs text-muted-foreground">
													{adminStrings.siteBroadcastVisibilityLabel}
													<Switch
														bind:checked={support.broadcastBoostyEnabled}
														aria-label={adminStrings.siteBroadcastBoostyAria}
													/>
												</label>
											</div>
										</div>
										<div class="grid gap-4 lg:grid-cols-[minmax(0,360px)_1fr]">
											<div>
												<div
													class="relative aspect-[1.586/1] w-full max-w-[20rem] overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_55%_75%,#ffd18c_0%,transparent_46%),radial-gradient(ellipse_at_15%_10%,#ff9d4c,transparent_55%),linear-gradient(135deg,#f15f2c,#ff8240_62%,#e94a20)] p-4 text-white shadow-[0_14px_35px_rgba(241,95,44,0.28)] sm:p-5"
												>
													<div
														class="pointer-events-none absolute inset-0 [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:48px_48px] opacity-20"
													></div>
													<div
														class="pointer-events-none absolute top-[28%] left-[42%] h-1 w-1 rounded-full bg-white/50"
													></div>
													<div
														class="pointer-events-none absolute top-[62%] right-[27%] h-1.5 w-1.5 rounded-full bg-white/30"
													></div>

													<div class="relative flex items-start justify-between gap-3">
														<div class="flex min-w-0 items-center gap-2.5">
															<BoostyIcon size={30} />
															<input
																bind:value={support.boostyTitle}
																aria-label={adminStrings.siteBoostyCardTitleAria}
																maxlength={255}
																placeholder="Boosty"
																class="w-full min-w-0 rounded-md bg-transparent text-xl font-extrabold tracking-tight text-white outline-none placeholder:text-white/40 focus-visible:bg-white/10 sm:text-2xl"
															/>
														</div>
														<span
															class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/30 bg-white/20 text-white shadow-sm backdrop-blur-sm"
														>
															<ArrowUpRight class="h-5 w-5" />
														</span>
													</div>

													<div class="absolute inset-x-4 bottom-4 sm:inset-x-5 sm:bottom-5">
														<input
															bind:value={support.boostyCardLabel}
															aria-label={adminStrings.siteBoostyCardLabelAria}
															maxlength={120}
															placeholder={strings.support.boostyCardLabel}
															class="w-full rounded-md bg-transparent text-[10px] font-semibold tracking-[0.16em] text-white/70 uppercase outline-none placeholder:text-white/40 focus-visible:bg-white/10"
														/>
														<textarea
															bind:value={support.boostyDescription}
															aria-label={adminStrings.siteBoostyCardDescriptionAria}
															maxlength={1000}
															rows="2"
															placeholder={adminStrings.siteDescPlaceholder}
															class="mt-1 w-full resize-none rounded-md bg-transparent text-sm leading-snug font-semibold text-white/95 outline-none placeholder:text-white/40 focus-visible:bg-white/10"
														></textarea>
													</div>
												</div>
												<div class="mt-2 flex max-w-[20rem] flex-col items-center gap-2">
													<p class="text-center text-[11px] text-muted-foreground">
														{adminStrings.siteBoostyCardEditHint}
													</p>
													<Button
														type="button"
														variant="outline"
														size="sm"
														class="gap-1.5"
														onclick={openBoostyPreview}
													>
														<Eye class="h-3.5 w-3.5" />
														{adminStrings.previewBtn}
														<span class="sr-only"> Boosty</span>
													</Button>
												</div>
											</div>
											<div class="space-y-3">
												<div class="space-y-1.5">
													<Label for="boosty-url">{adminStrings.siteLinkFieldLabel}</Label>
													<Input
														id="boosty-url"
														type="url"
														bind:value={support.boostyUrl}
														maxlength={1024}
													/>
												</div>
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
														{adminStrings.siteTgWalletDesc}
													</p>
												</div>
											</div>
											<label class="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
												{adminStrings.siteShowLabel}
												<Switch
													bind:checked={support.telegramWalletEnabled}
													aria-label={adminStrings.siteShowTgWalletAria}
												/>
											</label>
										</div>
										<div class="grid gap-4 lg:grid-cols-[minmax(0,360px)_1fr]">
											<div>
												<button
													type="button"
													class="block w-full max-w-[20rem] text-left transition hover:brightness-105"
													onclick={openTelegramPreview}
												>
													<TelegramWalletCard />
													<span class="sr-only">{adminStrings.siteOpenTgPreviewAria}</span>
												</button>
												<p class="mt-2 max-w-[20rem] text-center text-[11px] text-muted-foreground">
													{adminStrings.siteClickCardPreviewHint}
												</p>
											</div>
											<div class="space-y-3">
												<div class="space-y-1.5">
													<Label for="telegram-wallet-address"
														>{adminStrings.siteWalletAddressLabel}</Label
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
										<div class="flex flex-wrap items-center justify-between gap-3">
											<div class="flex items-center gap-2">
												<Wallet class="h-4 w-4 text-sky-500" />
												<div>
													<p class="text-sm font-semibold">{adminStrings.siteCryptoTitle}</p>
													<p class="text-xs text-muted-foreground">
														{adminStrings.siteCryptoDesc}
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
												{adminStrings.siteAddWalletBtn}
											</Button>
										</div>

										{#if support.wallets.length === 0}
											<p class="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
												{adminStrings.siteNoWallets}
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
																{adminStrings.siteCryptoWalletTitle}
															</p>
															<p class="text-xs text-muted-foreground">
																{adminStrings.siteCryptoWalletDesc}
															</p>
														</div>
													</div>
													<div class="flex shrink-0 items-center gap-2">
														<label class="flex items-center gap-2 text-xs text-muted-foreground">
															{adminStrings.siteShowLabel}
															<Switch
																bind:checked={wallet.enabled}
																aria-label={adminStrings.siteShowWalletAria}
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
															aria-label={adminStrings.siteDeleteWalletAria}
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
														>
															<CryptoWalletCard {wallet} />
															<span class="sr-only">{adminStrings.siteOpenWalletPreviewAria}</span>
														</button>
													</div>
													<div class="space-y-3">
														<div class="space-y-1.5">
															<Label>{adminStrings.siteNetworkLabel}</Label>
															<CryptoNetworkSelect
																bind:value={wallet.network}
																onchange={(network) => updateWalletNetwork(wallet, network)}
															/>
														</div>
														<div class="space-y-1.5">
															<Label>{adminStrings.siteCoinsLabel}</Label>
															<CryptoCoinSelect
																bind:coins={wallet.coins}
																allowed={CRYPTO_NETWORK_COINS[wallet.network]}
															/>
														</div>
														<div class="space-y-1.5">
															<Label for="wallet-address-{index}"
																>{adminStrings.siteAddressLabel}</Label
															>
															<Input
																id="wallet-address-{index}"
																bind:value={wallet.address}
																maxlength={255}
															/>
														</div>
														<div class="grid grid-cols-3 gap-2">
															<label class="space-y-1 text-[11px] text-muted-foreground">
																<span>{adminStrings.siteColor1}</span>
																<span class="flex items-center gap-1.5">
																	<input
																		type="color"
																		bind:value={wallet.colorFrom}
																		class="h-8 w-8 cursor-pointer rounded border border-border bg-transparent p-0.5"
																		aria-label={adminStrings.siteColor1Aria}
																	/>
																	<input
																		bind:value={wallet.colorFrom}
																		maxlength="7"
																		class="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 font-mono text-xs"
																	/>
																</span>
															</label>
															<label class="space-y-1 text-[11px] text-muted-foreground">
																<span>{adminStrings.siteColor2}</span>
																<span class="flex items-center gap-1.5">
																	<input
																		type="color"
																		bind:value={wallet.colorMid}
																		class="h-8 w-8 cursor-pointer rounded border border-border bg-transparent p-0.5"
																		aria-label={adminStrings.siteColor2Aria}
																	/>
																	<input
																		bind:value={wallet.colorMid}
																		maxlength="7"
																		class="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 font-mono text-xs"
																	/>
																</span>
															</label>
															<label class="space-y-1 text-[11px] text-muted-foreground">
																<span>{adminStrings.siteColor3}</span>
																<span class="flex items-center gap-1.5">
																	<input
																		type="color"
																		bind:value={wallet.colorTo}
																		class="h-8 w-8 cursor-pointer rounded border border-border bg-transparent p-0.5"
																		aria-label={adminStrings.siteColor3Aria}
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
													<p class="text-sm font-semibold">{adminStrings.siteCardTransferTitle}</p>
													<p class="text-xs text-muted-foreground">
														{adminStrings.siteCardTransferDesc}
													</p>
												</div>
											</div>
											<div class="flex flex-wrap items-center gap-3">
												<label class="flex items-center gap-2 text-xs text-muted-foreground">
													{adminStrings.siteBroadcastVisibilityLabel}
													<Switch
														bind:checked={support.broadcastCardsEnabled}
														aria-label={adminStrings.siteBroadcastCardsAria}
													/>
												</label>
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
													{adminStrings.siteAddCardBtn}
												</Button>
											</div>
										</div>

										{#if support.cards.length === 0}
											<p class="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
												{adminStrings.siteNoCards}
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
															<p class="text-sm font-semibold">{adminStrings.siteBankCardTitle}</p>
															<p class="text-xs text-muted-foreground">
																{adminStrings.siteBankCardDesc}
															</p>
														</div>
													</div>
													<div class="flex shrink-0 items-center gap-2">
														<label class="flex items-center gap-2 text-xs text-muted-foreground">
															{adminStrings.siteShowLabel}
															<Switch
																bind:checked={card.enabled}
																aria-label={adminStrings.siteShowCardAria}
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
															aria-label={adminStrings.siteDeleteCardAria}
														>
															<Trash2 class="h-4 w-4" />
														</Button>
													</div>
												</div>
												<div class="grid gap-4 lg:grid-cols-[minmax(0,320px)_1fr]">
													<div>
														<div
															class="relative aspect-[1.586/1] w-full max-w-[20rem] overflow-hidden rounded-2xl p-5 text-white shadow-lg"
															style={`background: linear-gradient(135deg, ${card.colorFrom || '#0f172a'}, ${card.colorMid || card.colorTo || '#1e3a8a'} 55%, ${card.colorTo || '#312e81'})`}
														>
															<div class="relative flex items-start justify-between gap-3">
																<input
																	bind:value={card.brand}
																	placeholder={adminStrings.siteCardBrandPlaceholder}
																	aria-label={adminStrings.siteCardBrandAria}
																	maxlength={120}
																	class="min-w-0 bg-transparent text-sm font-extrabold tracking-[0.12em] text-white outline-none placeholder:text-white/40"
																/>
																<CreditCard class="h-5 w-5 text-white/60" />
															</div>
															<div class="absolute inset-x-5 bottom-5">
																<input
																	bind:value={card.label}
																	placeholder={adminStrings.siteCardBankPlaceholder}
																	aria-label={adminStrings.siteCardBankAria}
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
																	aria-label={adminStrings.siteCardNumberAria}
																	maxlength={64}
																	class="mt-1 w-full bg-transparent font-mono text-lg tracking-[0.12em] text-white outline-none placeholder:text-white/35 sm:text-xl"
																/>
															</div>
														</div>
														<div class="mt-2 flex max-w-[20rem] justify-center">
															<Button
																type="button"
																variant="outline"
																size="sm"
																class="gap-1.5"
																onclick={() => openBankPreview(card)}
															>
																<Eye class="h-3.5 w-3.5" />
																{adminStrings.previewBtn}
																<span class="sr-only"> {adminStrings.siteBankCardTitle}</span>
															</Button>
														</div>
													</div>
													<div class="space-y-3">
														<div class="space-y-1.5">
															<Label for="card-pay-{index}" class="flex items-center gap-1.5">
																<Link2 class="h-3.5 w-3.5" />
																{adminStrings.siteCardPayUrlLabel}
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
																<span>{adminStrings.siteColor1}</span>
																<span class="flex items-center gap-1.5">
																	<input
																		type="color"
																		bind:value={card.colorFrom}
																		class="h-8 w-8 cursor-pointer rounded border border-border bg-transparent p-0.5"
																		aria-label={adminStrings.siteColor1Aria}
																	/>
																	<input
																		bind:value={card.colorFrom}
																		maxlength="7"
																		class="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 font-mono text-xs"
																	/>
																</span>
															</label>
															<label class="space-y-1 text-[11px] text-muted-foreground">
																<span>{adminStrings.siteColor2}</span>
																<span class="flex items-center gap-1.5">
																	<input
																		type="color"
																		bind:value={card.colorMid}
																		class="h-8 w-8 cursor-pointer rounded border border-border bg-transparent p-0.5"
																		aria-label={adminStrings.siteColor2Aria}
																	/>
																	<input
																		bind:value={card.colorMid}
																		maxlength="7"
																		class="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 font-mono text-xs"
																	/>
																</span>
															</label>
															<label class="space-y-1 text-[11px] text-muted-foreground">
																<span>{adminStrings.siteColor3}</span>
																<span class="flex items-center gap-1.5">
																	<input
																		type="color"
																		bind:value={card.colorTo}
																		class="h-8 w-8 cursor-pointer rounded border border-border bg-transparent p-0.5"
																		aria-label={adminStrings.siteColor3Aria}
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
								<BoostySupportModal
									bind:open={boostyPreviewOpen}
									title={support.boostyTitle}
									description={support.boostyDescription}
									boostyUrl={support.boostyUrl}
								/>
							{:else}
								<div class="space-y-3">
									<div class="flex flex-wrap items-end justify-between gap-3">
										<div>
											<h2 class="text-xl font-bold tracking-tight">
												{adminStrings.siteChannelsTitle}
											</h2>
											<p class="mt-1 text-xs text-muted-foreground">
												{adminStrings.siteChannelsDesc}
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
											{adminStrings.siteAddChannelBtn}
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
															title={adminStrings.contentDragActionTitle}
															aria-hidden="true"
															ondragstart={(event) => startCardDrag(event, index, 'link')}
															ondragend={() => endCardDrag('link')}
														>
															<GripVertical class="h-4 w-4" />
														</span>
														<Switch
															bind:checked={link.enabled}
															aria-label={adminStrings.siteShowLinkAria}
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
															aria-label={adminStrings.siteDeleteLinkAria}
														>
															<Trash2 class="h-4 w-4" />
														</Button>
													</div>
												</div>
												<Input
													bind:value={link.title}
													placeholder={adminStrings.siteTitlePlaceholder}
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
													placeholder={adminStrings.siteDescPlaceholder}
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
											<h2 class="text-xl font-bold tracking-tight">
												{adminStrings.siteWhySubscribeTitle}
											</h2>
											<p class="mt-1 text-xs text-muted-foreground">
												{adminStrings.siteWhySubscribeDesc}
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
											{adminStrings.siteAddBenefitBtn}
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
															title={adminStrings.contentDragActionTitle}
															aria-hidden="true"
															ondragstart={(event) => startCardDrag(event, index, 'benefit')}
															ondragend={() => endCardDrag('benefit')}
														>
															<GripVertical class="h-4 w-4" />
														</span>
														<Switch
															bind:checked={benefit.enabled}
															aria-label={adminStrings.siteShowBenefitAria}
														/>
														<Button
															type="button"
															variant="ghost"
															size="icon"
															class="text-muted-foreground hover:text-destructive"
															onclick={(event) => {
																community.benefits = community.benefits.filter(
																	(_, i) => i !== index
																);
																touchAutosave(event);
															}}
															aria-label={adminStrings.siteDeleteBenefitAria}
														>
															<Trash2 class="h-4 w-4" />
														</Button>
													</div>
												</div>
												<Input
													bind:value={benefit.title}
													placeholder={adminStrings.siteTitleFieldLabel}
													maxlength={255}
													class="font-semibold"
												/>
												<Textarea
													bind:value={benefit.description}
													placeholder={adminStrings.siteDescPlaceholder}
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
								sticky
								hideWhenClean
								onCancel={resetCurrentPageEdits}
							/>
						</form>
						{#if activePage === 'about'}
							<section
								class="rounded-2xl border border-border/60 bg-muted/20 p-4 transition {aboutBlockDragKey ===
								'translators'
									? 'opacity-60'
									: ''} {aboutBlockDropKey === 'translators' &&
								aboutBlockDragKey &&
								aboutBlockDragKey !== 'translators'
									? 'ring-2 ring-primary ring-offset-2'
									: ''}"
								aria-label={adminStrings.siteTranslatorsTitle}
								style:order={about.sectionOrder.indexOf('translators') + 1}
								ondragover={(event) => overAboutBlock(event, 'translators')}
								ondrop={(event) => dropAboutBlock(event, 'translators')}
							>
								<div class="mb-3 flex flex-wrap items-center justify-between gap-3">
									<div class="flex min-w-0 items-center gap-2">
										<span
											class="cursor-grab rounded p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground active:cursor-grabbing"
											draggable="true"
											title={adminStrings.contentDragActionTitle}
											aria-hidden="true"
											ondragstart={(event) => startAboutBlockDrag(event, 'translators')}
											ondragend={endAboutBlockDrag}
										>
											<GripVertical class="h-4 w-4" />
										</span>
										<div>
											<h2 class="flex items-center gap-1.5 text-sm font-semibold">
												<Languages class="h-4 w-4 text-primary" />
												{adminStrings.siteTranslatorsTitle}
											</h2>
											<p class="text-xs text-muted-foreground">
												{adminStrings.siteTranslatorsDesc}
											</p>
										</div>
									</div>
									<Button
										size="sm"
										variant="outline"
										class="gap-1.5"
										onclick={() => (newTranslatorOpen = !newTranslatorOpen)}
									>
										<Plus class="h-4 w-4" />
										{newTranslatorOpen
											? adminStrings.siteCollapseBtn
											: adminStrings.siteAddTranslatorBtn}
									</Button>
								</div>
								{#if newTranslatorOpen}
									<form
										method="POST"
										action="?/addTranslator"
										use:enhance
										class="mb-4 grid gap-3 rounded-xl border bg-card p-4 md:grid-cols-2"
									>
										<div class="space-y-1.5">
											<Label for="translator-name">{adminStrings.siteNamePlaceholder}</Label>
											<Input
												id="translator-name"
												name="name"
												placeholder={adminStrings.siteTranslatorNamePlaceholder}
												maxlength={255}
												required
											/>
										</div>
										<div class="space-y-1.5">
											<Label for="translator-role">{adminStrings.siteRolePlaceholder}</Label>
											<Input
												id="translator-role"
												name="role"
												placeholder={adminStrings.siteTranslatorRolePlaceholder}
												maxlength={120}
											/>
										</div>
										<div class="space-y-1.5">
											<Label for="translator-user-id">{adminStrings.siteUserIdLabel}</Label>
											<Input
												id="translator-user-id"
												name="userId"
												placeholder={adminStrings.siteOptionalPlaceholder}
												maxlength={255}
											/>
										</div>
										<input type="hidden" name="links" value={JSON.stringify(newTranslatorLinks)} />
										<input type="hidden" name="enabled" value={String(newTranslatorEnabled)} />
										<label
											class="flex items-center gap-2 text-xs text-muted-foreground md:col-span-2"
										>
											{adminStrings.siteShowTranslatorAria}
											<Switch
												bind:checked={newTranslatorEnabled}
												aria-label={adminStrings.siteShowTranslatorAria}
											/>
										</label>
										<div class="space-y-1.5 md:col-span-2">
											<Label>{adminStrings.siteSocialLinksLabel}</Label>
											<SocialLinksEditor bind:links={newTranslatorLinks} />
										</div>
										<div class="space-y-1.5 md:col-span-2">
											<Label for="translator-description">{adminStrings.siteDescPlaceholder}</Label>
											<Textarea
												id="translator-description"
												name="description"
												rows={2}
												maxlength={2000}
											/>
										</div>
										<div class="md:col-span-2">
											<Button type="submit" size="sm" class="gap-1.5">{strings.common.save}</Button>
										</div>
									</form>
								{/if}

								{#if data.translators.length === 0}
									<p class="rounded-xl border border-dashed p-4 text-xs text-muted-foreground">
										{adminStrings.siteNoTranslators}
									</p>
								{:else}
									<div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" role="list">
										{#each orderedTranslators as translator, index (translator.id)}
											{@const draft = translatorDrafts[translator.id]}
											<div
												role="listitem"
												class="rounded-xl border border-border/60 bg-card p-3 transition {translatorDragIndex ===
												index
													? 'opacity-50'
													: ''} {translatorDropIndex === index && translatorDragIndex !== null
													? 'ring-2 ring-primary ring-offset-2'
													: ''}"
												ondragover={(event) => overTranslatorCard(event, index)}
												ondrop={(event) => dropTranslatorCard(event, index)}
											>
												<form
													id="translator-update-{translator.id}"
													method="POST"
													action="?/updateTranslator"
													use:enhance={() => {
														translatorPending[translator.id] = true;
														return async ({ update, result }) => {
															await preserveScroll(() =>
																update({ reset: false, invalidateAll: false })
															);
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
												>
													<input type="hidden" name="id" value={translator.id} />
													<div class="mb-2 flex items-start justify-between gap-2">
														<div
															class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-extrabold text-primary"
														>
															{(draft?.name || translator.name).charAt(0).toUpperCase() || '?'}
														</div>
														<div class="flex items-center gap-0.5">
															<span
																class="cursor-grab rounded p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground active:cursor-grabbing"
																draggable="true"
																title={adminStrings.contentDragActionTitle}
																aria-hidden="true"
																ondragstart={(event) => startTranslatorDrag(event, index)}
																ondragend={endTranslatorDrag}
															>
																<GripVertical class="h-4 w-4" />
															</span>
															<Switch
																bind:checked={translatorEnabledMap[translator.id]}
																aria-label={adminStrings.siteShowTranslatorAria}
															/>
															<Button
																type="submit"
																form="translator-delete-{translator.id}"
																variant="ghost"
																size="icon-xs"
																class="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
																title={adminStrings.siteDeleteTranslatorTitle}
																aria-label={adminStrings.siteDeleteTranslatorTitle}
															>
																<Trash2 class="h-3.5 w-3.5" />
															</Button>
														</div>
													</div>
													<div class="space-y-1.5">
														<Input
															id="edit-name-{translator.id}"
															name="name"
															bind:value={translatorDrafts[translator.id].name}
															placeholder={adminStrings.siteNamePlaceholder}
															aria-label={adminStrings.siteNamePlaceholder}
															maxlength={255}
															required
															class="h-8 text-xs font-semibold"
														/>
														<Input
															id="edit-role-{translator.id}"
															name="role"
															bind:value={translatorDrafts[translator.id].role}
															placeholder={adminStrings.siteRolePlaceholder}
															aria-label={adminStrings.siteRolePlaceholder}
															maxlength={120}
															class="h-8 text-xs"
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
													<details
														class="group mt-2 rounded-lg border border-border/50 bg-muted/20 px-2 py-1.5"
													>
														<summary
															class="flex cursor-pointer list-none items-center justify-between gap-2 text-[11px] text-muted-foreground [&::-webkit-details-marker]:hidden"
														>
															{adminStrings.siteTranslatorDetailsSummary}
															<ChevronDown
																class="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-180"
															/>
														</summary>
														<div class="mt-2 space-y-2">
															<div class="space-y-1">
																<Label for="edit-user-{translator.id}" class="text-[11px]"
																	>{adminStrings.siteUserIdLabel}</Label
																>
																<Input
																	id="edit-user-{translator.id}"
																	name="userId"
																	bind:value={translatorDrafts[translator.id].userId}
																	placeholder={adminStrings.siteOptionalPlaceholder}
																	maxlength={255}
																	class="h-8 text-xs"
																/>
															</div>
															<div class="space-y-1">
																<Label class="text-[11px]"
																	>{adminStrings.siteSocialLinksLabel}</Label
																>
																<SocialLinksEditor bind:links={translatorLinkMap[translator.id]} />
															</div>
															<div class="space-y-1">
																<Label for="edit-description-{translator.id}" class="text-[11px]"
																	>{adminStrings.siteDescPlaceholder}</Label
																>
																<Textarea
																	id="edit-description-{translator.id}"
																	name="description"
																	bind:value={translatorDrafts[translator.id].description}
																	rows={2}
																	maxlength={2000}
																	class="text-xs"
																/>
															</div>
														</div>
													</details>
													<div class="mt-2">
														<AdminFormSaveBar
															dirty={Boolean(translatorDirty[translator.id])}
															pending={Boolean(translatorPending[translator.id])}
															justSaved={Boolean(translatorSaved[translator.id])}
															hideWhenClean
														/>
													</div>
												</form>
												<form
													id="translator-delete-{translator.id}"
													method="POST"
													action="?/deleteTranslator"
													use:enhance
													class="hidden"
												>
													<input type="hidden" name="id" value={translator.id} />
												</form>
											</div>
										{/each}
									</div>
								{/if}
								<form
									bind:this={translatorOrderForm}
									method="POST"
									action="?/reorderTranslators"
									use:enhance={reorderTranslatorsEnhance}
									class="hidden"
								>
									<input type="hidden" name="order" value={translatorOrderPayload} />
								</form>
							</section>
						{/if}
					</div>
				{/key}
			</CardContent>
		</Card>
	{/if}
</div>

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
		if (activePage === 'ads') cancelAdEdits();
		else resetCurrentPageEdits();
		if (target) applySelectPage(target);
	}}
	onCancel={() => {
		confirmTabSwitchOpen = false;
		pendingTabTarget = null;
	}}
/>
