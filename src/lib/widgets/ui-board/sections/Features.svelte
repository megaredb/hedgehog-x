<script lang="ts">
	import {
		CircleAlert,
		Coins,
		Headphones,
		Image as ImageIcon,
		Infinity as InfinityIcon,
		ListMusic,
		Loader2,
		MessageCircle,
		MessageSquare
	} from '@lucide/svelte';
	import { adminStrings, strings } from '$lib/shared/constants';
	import { pluralRu } from '$lib/shared/lib/utils';
	import {
		CRYPTO_NETWORK_COLORS,
		CRYPTO_NETWORK_LABELS,
		type SiteCryptoWallet
	} from '$lib/shared/types';
	import { Button } from '$lib/shared/ui/button';
	import { UserAvatar } from '$lib/shared/ui/common';
	import { Input } from '$lib/shared/ui/input';
	import { BaseModal, ConfirmModal } from '$lib/shared/ui/overlay';
	import * as Tabs from '$lib/shared/ui/tabs';
	import type { TabBarItem } from '$lib/shared/ui/tabs';
	import { Textarea } from '$lib/shared/ui/textarea';
	import BoostySupportCard from '$lib/features/support/ui/BoostySupportCard.svelte';
	import CryptoWalletCard from '$lib/features/support/ui/CryptoWalletCard.svelte';
	import SupportCardModal from '$lib/features/support/ui/SupportCardModal.svelte';
	import TelegramWalletCard from '$lib/features/support/ui/TelegramWalletCard.svelte';
	import BoardSection from '../parts/BoardSection.svelte';
	import Specimen from '../parts/Specimen.svelte';
	import StateCell from '../parts/StateCell.svelte';
	import FilterChip from './feature-parts/FilterChip.svelte';
	import DownloadCases from './feature-parts/DownloadCases.svelte';
	import BroadcastListCases from './feature-parts/BroadcastListCases.svelte';
	import SettingsCases from './feature-parts/SettingsCases.svelte';
	import SubscriptionCases from './feature-parts/SubscriptionCases.svelte';
	import ProfileAuthCases from './feature-parts/ProfileAuthCases.svelte';
	import VolumeHeaderCases from './feature-parts/VolumeHeaderCases.svelte';
	import VolumeChaptersCases from './feature-parts/VolumeChaptersCases.svelte';
	import VolumeTabsCases from './feature-parts/VolumeTabsCases.svelte';
	import VolumePageCases from './feature-parts/VolumePageCases.svelte';
	import AdminContentPageCases from './feature-parts/AdminContentPageCases.svelte';
	import AdminContentChapterCases from './feature-parts/AdminContentChapterCases.svelte';
	import AdminContentMediaCases from './feature-parts/AdminContentMediaCases.svelte';
	import AdminContentDialogsCases from './feature-parts/AdminContentDialogsCases.svelte';
	import AdminSiteCases from './feature-parts/AdminSiteCases.svelte';
	import AdminUsersCases from './feature-parts/AdminUsersCases.svelte';
	import AdminMediaCases from './feature-parts/AdminMediaCases.svelte';
	import AdminBroadcastsCases from './feature-parts/AdminBroadcastsCases.svelte';
	import AdminBroadcastAssetsCases from './feature-parts/AdminBroadcastAssetsCases.svelte';
	import AdminRestAnalyticsCases from './feature-parts/AdminRestAnalyticsCases.svelte';
	import AdminRestNotificationsCases from './feature-parts/AdminRestNotificationsCases.svelte';
	import AdminRestSharedCases from './feature-parts/AdminRestSharedCases.svelte';
	import SupportBlockCases from './feature-parts/SupportBlockCases.svelte';
	import SupportModalCases from './feature-parts/SupportModalCases.svelte';
	import FeatureBookmarksCases from './feature-parts/FeatureBookmarksCases.svelte';
	import FeatureContentCases from './feature-parts/FeatureContentCases.svelte';
	import FeatureShowcaseCases from './feature-parts/FeatureShowcaseCases.svelte';
	import FeatureMiscCases from './feature-parts/FeatureMiscCases.svelte';
	import RouteShellCases from './feature-parts/RouteShellCases.svelte';
	import RouteAdminLegalCases from './feature-parts/RouteAdminLegalCases.svelte';
	import SharedComplexCases from './feature-parts/SharedComplexCases.svelte';
	import SharedCommonCases from './feature-parts/SharedCommonCases.svelte';
	import SharedControlsCases from './feature-parts/SharedControlsCases.svelte';

	type DesktopTab = 'chat' | 'program' | 'info' | 'bookmarks' | 'none';
	const desktopTabs: TabBarItem<DesktopTab>[] = [
		{ value: 'chat', label: strings.broadcasts.tabChat },
		{ value: 'program', label: strings.broadcasts.tabProgram },
		{ value: 'info', label: strings.broadcasts.tabInfo },
		{ value: 'bookmarks', label: strings.broadcasts.tabBookmarks }
	];
	let desktopTab = $state<DesktopTab>('chat');

	type MobileTab = 'overview' | 'chat' | 'program' | 'donate' | 'none';
	const mobileTabs: TabBarItem<MobileTab>[] = [
		{ value: 'overview', label: strings.broadcasts.tabOverview, icon: ImageIcon },
		{ value: 'chat', label: strings.broadcasts.tabChat, icon: MessageCircle },
		{ value: 'program', label: strings.broadcasts.tabProgramShort, icon: ListMusic },
		{ value: 'donate', label: strings.broadcasts.tabDonate, icon: Coins }
	];
	let mobileTab = $state<MobileTab>('chat');

	let volumeTab = $state('chapters');

	interface Chip {
		value: string;
		label: string;
		count: number;
		disabled?: boolean;
	}
	const filterChips: Chip[] = [
		{ value: 'all', label: 'Все', count: 42 },
		{ value: 'active', label: 'Активные', count: 12 },
		{ value: 'errors', label: 'Ошибки', count: 3 },
		{ value: 'archive', label: 'Архив', count: 0, disabled: true }
	];
	let filterValue = $state('all');

	const ethPalette = CRYPTO_NETWORK_COLORS.ethereum;
	const ethereumWallet: SiteCryptoWallet = {
		enabled: true,
		network: 'ethereum',
		coins: ['eth', 'usdt'],
		address: '0x71C8f0E4b7A20c42dE1a6B5e9F3D8c2A4b6E1f07',
		qrUrl: '',
		colorFrom: '',
		colorMid: '',
		colorTo: ''
	};
	const telegramAddress = 'UQBx9kL2mNpQrStUvWxYz1234567890abcdefghijKLMNOPQRST';

	let grantMode = $state<'days' | 'amount' | 'lifetime'>('days');
	let grantDays = $state(30);
	let grantAmount = $state(1000);
	let grantNote = $state('');
	const grantDaysValue = $derived(
		grantMode === 'amount'
			? Math.max(0, Math.floor(Number(grantAmount) / 7) || 0)
			: Math.max(0, Math.floor(Number(grantDays) || 0))
	);
	const grantRemainder = $derived(
		Math.max(0, Math.round(Number(grantAmount) - grantDaysValue * 7))
	);
	const grantButtonLabel = $derived(
		grantMode === 'lifetime'
			? adminStrings.usersGrantLifetimeBtn
			: `${grantMode === 'amount' ? adminStrings.usersGrantAmountBtnPrefix : adminStrings.usersGrantDaysBtnPrefix}${grantDaysValue} ${pluralRu(grantDaysValue, 'день', 'дня', 'дней')}`
	);
	const grantNewLabel = $derived(
		grantMode === 'lifetime'
			? adminStrings.usersUnlimited
			: `10.02.2027 · ${grantDaysValue} ${pluralRu(grantDaysValue, 'день', 'дня', 'дней')}`
	);
</script>

<BoardSection
	id="level-features"
	index="03"
	title="features — интерактивные сценарии"
	subtitle="Табы и сегменты, фильтры-чипы, способы оплаты и модальные окна в открытом виде. Каждый сценарий собран из настоящих компонентов; inline-превью диалогов включает modal=false и portalProps с disabled: true."
>
	<Specimen
		file="src/lib/features/downloads/ui/parts/DownloadsHero.svelte"
		provenance="real"
		note="пилот downloads: h1, subtitle, domain notice и бейдж занятого места; props — demo-байты, строки из strings.downloads"
	>
		<div class="ub-state-grid">
			<StateCell state="default · без загрузок" provenance="real">
				<DownloadCases part="hero" />
			</StateCell>
			<StateCell state="used · 530.0 МБ" provenance="real">
				<DownloadCases part="hero-used" />
			</StateCell>
		</div>
	</Specimen>

	<Specimen
		file="src/lib/features/downloads/ui/parts/ActiveDownloadsSection.svelte"
		provenance="real"
		note="реальная секция очереди: DownloadVolumeList → DownloadVolumeGroup + DownloadChapterRow; props mock: downloading 42% + queued; действия no-op"
	>
		<StateCell state="active · downloading + queued" provenance="real">
			<DownloadCases part="active" />
		</StateCell>
	</Specimen>

	<Specimen
		file="src/lib/features/downloads/ui/parts/ReplayOfflineSection.svelte"
		provenance="real"
		note="реальная секция офлайн-записей: ссылка на эфир + BroadcastReplayOfflinePanel; props mock: queued, snapshot=null"
	>
		<StateCell state="replay · queued" provenance="real">
			<DownloadCases part="replay" />
		</StateCell>
	</Specimen>

	<Specimen
		file="src/lib/features/downloads/ui/parts/SavedDownloadsSection.svelte"
		provenance="real"
		note="реальная секция сохранённых томов: DownloadVolumeList, DownloadChapterRow, Empty, PaginationBar; props mock: 7 групп → 2 страницы, клик «Главы» раскрывает строки"
	>
		<div class="ub-state-grid">
			<StateCell state="saved · page 1/2" provenance="real">
				<DownloadCases part="saved" />
			</StateCell>
			<StateCell state="empty" provenance="real">
				<DownloadCases part="saved-empty" />
			</StateCell>
		</div>
	</Specimen>

	<Specimen
		file="src/lib/shared/ui/tabs/tab-bar.svelte"
		provenance="real"
		note="desktop: rounded-lg px-2 py-1.5 text-[11px]; mobile: min-h-11 и text-white/70 — нужна тёмная подложка"
	>
		<div class="ub-state-grid">
			<StateCell state="default · selected" force={null} provenance="real">
				<Tabs.TabBar
					items={desktopTabs}
					value={desktopTab}
					onSelect={(value) => (desktopTab = value)}
					variant="desktop"
				/>
			</StateCell>
			<StateCell state="hover" provenance="forced">
				<Tabs.TabBar items={desktopTabs} value="chat" onSelect={() => {}} variant="desktop" />
			</StateCell>
			<StateCell state="pressed" provenance="mock">
				<Tabs.TabBar items={desktopTabs} value="chat" onSelect={() => {}} variant="desktop" />
			</StateCell>
			<StateCell state="focus" provenance="mock">
				<Tabs.TabBar items={desktopTabs} value="chat" onSelect={() => {}} variant="desktop" />
			</StateCell>
			<StateCell state="unselected" force={null} provenance="real">
				<Tabs.TabBar items={desktopTabs} value="none" onSelect={() => {}} variant="desktop" />
			</StateCell>
			<StateCell state="selected" force={null} provenance="real">
				<Tabs.TabBar items={desktopTabs} value="program" onSelect={() => {}} variant="desktop" />
			</StateCell>
		</div>
	</Specimen>

	<Specimen
		file="src/lib/shared/ui/tabs/tab-bar.svelte"
		provenance="real"
		note="mobile-вариант: активный bg-white/20, неактивный text-white/70; горизонтальный скролл без скроллбара"
	>
		<div class="ub-state-grid">
			<StateCell state="default · selected" force={null} provenance="real">
				<div class="ub-mobile-tab-surface">
					<Tabs.TabBar
						items={mobileTabs}
						value={mobileTab}
						onSelect={(value) => (mobileTab = value)}
						variant="mobile"
					/>
				</div>
			</StateCell>
			<StateCell state="hover" provenance="forced">
				<div class="ub-mobile-tab-surface">
					<Tabs.TabBar items={mobileTabs} value="chat" onSelect={() => {}} variant="mobile" />
				</div>
			</StateCell>
			<StateCell state="pressed" provenance="mock">
				<div class="ub-mobile-tab-surface">
					<Tabs.TabBar items={mobileTabs} value="chat" onSelect={() => {}} variant="mobile" />
				</div>
			</StateCell>
			<StateCell state="focus" provenance="mock">
				<div class="ub-mobile-tab-surface">
					<Tabs.TabBar items={mobileTabs} value="chat" onSelect={() => {}} variant="mobile" />
				</div>
			</StateCell>
			<StateCell state="unselected" force={null} provenance="real">
				<div class="ub-mobile-tab-surface">
					<Tabs.TabBar items={mobileTabs} value="none" onSelect={() => {}} variant="mobile" />
				</div>
			</StateCell>
		</div>
	</Specimen>

	<Specimen
		file="src/lib/features/volume/ui/BookVolumePage.svelte"
		provenance="real"
		note="реальные Tabs: 4 триггера в rounded-xl bg-muted/60 p-1; активный — data-active:bg-background"
	>
		<StateCell state="default · interactive" force={null} provenance="real">
			<div class="w-[620px] max-w-full">
				<Tabs.Root bind:value={volumeTab}>
					<Tabs.List
						class="grid w-full grid-cols-2 gap-1 rounded-xl bg-muted/60 p-1 group-data-horizontal/tabs:h-auto sm:grid-cols-4"
					>
						<Tabs.Trigger
							value="chapters"
							class="min-h-11 w-full min-w-0 justify-center gap-1.5 rounded-lg px-2.5 py-2 text-[13px] leading-tight sm:min-h-0 sm:px-2 sm:py-1 sm:text-sm"
						>
							<Headphones class="h-4 w-4 shrink-0" />
							<span class="truncate">{strings.volume.chaptersTab} (24)</span>
						</Tabs.Trigger>
						<Tabs.Trigger
							value="bookmarks"
							class="min-h-11 w-full min-w-0 justify-center gap-1.5 rounded-lg px-2.5 py-2 text-[13px] leading-tight sm:min-h-0 sm:px-2 sm:py-1 sm:text-sm"
						>
							<MessageSquare class="h-4 w-4 shrink-0" />
							<span class="truncate">{strings.volume.bookmarksTab} (7)</span>
						</Tabs.Trigger>
						<Tabs.Trigger
							value="illustrations"
							class="min-h-11 w-full min-w-0 justify-center gap-1.5 rounded-lg px-2.5 py-2 text-[13px] leading-tight sm:min-h-0 sm:px-2 sm:py-1 sm:text-sm"
						>
							<ImageIcon class="h-4 w-4 shrink-0" />
							<span class="truncate">{strings.volume.illustrationsTab}</span>
						</Tabs.Trigger>
						<Tabs.Trigger
							value="comments"
							class="min-h-11 w-full min-w-0 justify-center gap-1.5 rounded-lg px-2.5 py-2 text-[13px] leading-tight sm:min-h-0 sm:px-2 sm:py-1 sm:text-sm"
						>
							<MessageCircle class="h-4 w-4 shrink-0" />
							<span class="truncate">{strings.volume.commentsTab}</span>
						</Tabs.Trigger>
					</Tabs.List>
					<Tabs.Content
						value="chapters"
						class="mt-3 rounded-xl border border-dashed border-border/70 p-4 text-xs text-muted-foreground"
					>
						{strings.volume.chaptersTab}: 24 главы — список рендерит VolumeChaptersTab
					</Tabs.Content>
					<Tabs.Content
						value="bookmarks"
						class="mt-3 rounded-xl border border-dashed border-border/70 p-4 text-xs text-muted-foreground"
					>
						{strings.volume.bookmarksTab}: 7 закладок — VolumeBookmarksTab
					</Tabs.Content>
					<Tabs.Content
						value="illustrations"
						class="mt-3 rounded-xl border border-dashed border-border/70 p-4 text-xs text-muted-foreground"
					>
						{strings.volume.illustrationsTab}: VolumeIllustrationsTab
					</Tabs.Content>
					<Tabs.Content
						value="comments"
						class="mt-3 rounded-xl border border-dashed border-border/70 p-4 text-xs text-muted-foreground"
					>
						{strings.volume.commentsTab}: ChapterCommentsDrawer
					</Tabs.Content>
				</Tabs.Root>
			</div>
		</StateCell>
	</Specimen>

	<Specimen
		file="src/lib/features/admin/ui/errors/AdminErrorsPage.svelte"
		provenance="mock"
		note="фильтры — нативные button rounded-md (bg-foreground / bg-primary), не rounded-full Button/Badge"
	>
		<div class="ub-state-grid">
			<StateCell state="default" force={null} provenance="real">
				<div
					class="flex flex-wrap items-center gap-1.5"
					role="group"
					aria-label="Фильтр по статусу"
				>
					{#each filterChips as chip (chip.value)}
						<FilterChip
							label={chip.label}
							count={chip.count}
							active={filterValue === chip.value}
							disabled={chip.disabled}
							onclick={() => (filterValue = chip.value)}
						/>
					{/each}
				</div>
			</StateCell>
			<StateCell state="selected" force={null} provenance="real">
				<FilterChip label="Активные" count={12} active={true} />
			</StateCell>
			<StateCell state="unselected" force={null} provenance="real">
				<FilterChip label="Ошибки" count={3} />
			</StateCell>
			<StateCell state="hover" provenance="forced">
				<FilterChip label="Активные" count={12} />
			</StateCell>
			<StateCell state="pressed" provenance="forced">
				<FilterChip label="Активные" count={12} />
			</StateCell>
			<StateCell state="focus" provenance="forced">
				<FilterChip label="Активные" count={12} />
			</StateCell>
			<StateCell state="disabled" provenance="real">
				<FilterChip label="Архив" count={0} disabled />
			</StateCell>
		</div>
	</Specimen>

	<Specimen
		file="src/lib/features/support/ui/SupportBlock.svelte"
		provenance="real"
		note="плитки — реальные BoostySupportCard / TelegramWalletCard / CryptoWalletCard внутри button с hover:brightness-105; кошелёк mock (SiteCryptoWallet)"
	>
		<div class="ub-state-grid">
			<StateCell state="default" force={null} provenance="real">
				<div class="w-[260px]">
					<button
						type="button"
						class="group block w-full text-left transition hover:brightness-105"
						aria-label={strings.support.openBoostyAria}
					>
						<BoostySupportCard
							title="Boosty"
							description="Закрытый чат и бонусы подписчиков"
							caption={strings.support.boostyCardLabel}
						/>
					</button>
				</div>
			</StateCell>
			<StateCell state="hover" provenance="forced">
				<div class="w-[260px]">
					<button
						type="button"
						class="group block w-full text-left transition hover:brightness-105"
						aria-label={strings.broadcasts.openTelegramWalletSr}
					>
						<TelegramWalletCard />
					</button>
				</div>
			</StateCell>
			<StateCell state="focus" provenance="mock">
				<div class="w-[260px]">
					<button
						type="button"
						class="group block w-full text-left transition hover:brightness-105"
						aria-label={strings.broadcasts.openWalletQrSr}
					>
						<CryptoWalletCard wallet={ethereumWallet} />
					</button>
				</div>
			</StateCell>
		</div>
	</Specimen>

	<Specimen
		file="src/lib/shared/ui/overlay/ConfirmModal.svelte"
		provenance="real"
		note="destructive-подтверждение удаления тома: confirm — variant=destructive, cancel — outline; чекбокс R2 из ConfirmDeleteForm"
	>
		<StateCell state="open · destructive" force={null} provenance="real">
			<div class="ub-inline-modal ub-inline-modal--compact ub-feature-modal-frame">
				<ConfirmModal
					open={true}
					modal={false}
					portalProps={{ disabled: true }}
					title={`${adminStrings.volumeDeleteConfirmTitlePrefix}Король-нежить${adminStrings.volumeDeleteConfirmTitleSuffix}`}
					description={adminStrings.volumeDeleteConfirmDesc}
					confirmLabel={adminStrings.volumeDeleteBtn}
					destructive={true}
					onConfirm={() => {}}
					onCancel={() => {}}
				>
					<div class="space-y-2">
						<label
							class="flex cursor-pointer items-start gap-2.5 rounded-lg border border-destructive/25 bg-destructive/5 p-3 text-left text-xs"
						>
							<input
								type="checkbox"
								class="mt-0.5 h-4 w-4 shrink-0 rounded border-input accent-destructive"
							/>
							<span class="space-y-0.5">
								<span class="block font-medium text-foreground"
									>{adminStrings.volumeDeleteFilesLabel}</span
								>
								<span class="block text-[11px] text-muted-foreground"
									>{adminStrings.volumeDeleteFilesDesc}</span
								>
							</span>
						</label>
					</div>
				</ConfirmModal>
			</div>
		</StateCell>
	</Specimen>

	<Specimen
		file="src/lib/features/admin/ui/users/AdminUsersPage.svelte"
		provenance="real"
		note="grant-диалог: BaseModal + реальные Input / Textarea / Button / UserAvatar; inline через modal=false + portalProps.disabled"
	>
		<StateCell state="open · grant" force={null} provenance="real">
			<div class="ub-inline-modal ub-inline-modal--tall ub-feature-modal-frame">
				<BaseModal
					open={true}
					modal={false}
					portalProps={{ disabled: true }}
					title={adminStrings.usersGrantModalTitle}
					description={`${adminStrings.usersGrantModalDescPrefix}7${adminStrings.usersGrantModalDescSuffix}`}
					widthClass="sm:max-w-xl"
					onClose={() => {}}
				>
					<div class="space-y-4">
						<div class="flex items-center gap-3 rounded-lg border bg-muted/40 p-2.5">
							<UserAvatar name="Анна Ковалёва" premium size={36} decorative />
							<div class="min-w-0 flex-1">
								<p class="truncate text-sm font-semibold">Анна Ковалёва</p>
								<p class="truncate text-xs text-muted-foreground">anna@example.com · Telegram</p>
							</div>
							<div class="text-right text-xs">
								<p class="text-muted-foreground">{adminStrings.usersNowLabel}</p>
								<p class="font-medium">до 12.01.2027</p>
							</div>
						</div>

						<div class="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
							<button
								type="button"
								class="rounded-md px-3 py-1.5 text-xs font-medium {grantMode === 'days'
									? 'bg-background text-foreground shadow-xs'
									: 'text-muted-foreground'}"
								onclick={() => (grantMode = 'days')}>{adminStrings.usersGrantModeDays}</button
							>
							<button
								type="button"
								class="rounded-md px-3 py-1.5 text-xs font-medium {grantMode === 'amount'
									? 'bg-background text-foreground shadow-xs'
									: 'text-muted-foreground'}"
								onclick={() => (grantMode = 'amount')}>{adminStrings.usersGrantModeAmount}</button
							>
							<button
								type="button"
								class="rounded-md px-3 py-1.5 text-xs font-medium {grantMode === 'lifetime'
									? 'bg-background text-foreground shadow-xs'
									: 'text-muted-foreground'}"
								onclick={() => (grantMode = 'lifetime')}
								>{adminStrings.usersGrantModeLifetime}</button
							>
						</div>

						{#if grantMode === 'days'}
							<label class="block space-y-1.5 text-xs font-medium">
								{adminStrings.usersGrantDaysCountLabel}
								<Input name="days" type="number" min="1" max="36500" bind:value={grantDays} />
								<span class="block text-[11px] font-normal text-muted-foreground"
									>{adminStrings.usersGrantDaysExamplePrefix}210{adminStrings.usersGrantDaysExampleSuffix}</span
								>
							</label>
						{:else if grantMode === 'amount'}
							<label class="block space-y-1.5 text-xs font-medium">
								{adminStrings.usersGrantAmountLabel}
								<Input
									name="amountRub"
									type="number"
									min="7"
									max="1000000"
									bind:value={grantAmount}
								/>
								<span class="block text-[11px] font-normal text-muted-foreground"
									>{grantDaysValue}
									{pluralRu(
										grantDaysValue,
										'день',
										'дня',
										'дней'
									)}{adminStrings.usersGrantRemainderMiddle}{grantRemainder}{adminStrings.usersGrantRemainderSuffix}</span
								>
							</label>
						{:else}
							<div
								class="flex gap-2 rounded-lg border border-warning-500/30 bg-warning-500/10 p-2.5 text-xs text-warning-800 dark:text-warning-200"
							>
								<InfinityIcon class="mt-0.5 h-4 w-4 shrink-0" />
								{adminStrings.usersGrantLifetimeWarn}
							</div>
						{/if}

						<div
							class="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg border border-success-500/20 bg-success-500/5 p-3 text-xs"
						>
							<div>
								<p class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
									{adminStrings.usersNowLabel}
								</p>
								<p class="mt-0.5 font-semibold">до 12.01.2027</p>
							</div>
							<span class="text-success-600">→</span>
							<div>
								<p class="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
									{adminStrings.usersWillBecomeLabel}
								</p>
								<p class="mt-0.5 font-semibold">{grantNewLabel}</p>
							</div>
						</div>

						<label class="block space-y-1.5 text-xs font-medium">
							{adminStrings.usersCommentLabel}
							<span class="font-normal text-muted-foreground"
								>{adminStrings.usersOptionalSuffix}</span
							>
							<Textarea
								class="min-h-20"
								placeholder={adminStrings.usersGrantNotePlaceholder}
								bind:value={grantNote}
							/>
							<span class="block text-[11px] font-normal text-muted-foreground"
								>{adminStrings.usersGrantNoteHint}</span
							>
						</label>

						<div class="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
							<p class="max-w-70 text-[11px] text-muted-foreground">
								{adminStrings.usersGrantAuditHint}
							</p>
							<div class="flex gap-2">
								<Button type="button" variant="outline">{strings.common.cancel}</Button>
								<Button type="button" disabled={grantMode !== 'lifetime' && grantDaysValue < 1}
									>{grantButtonLabel}</Button
								>
							</div>
						</div>
					</div>
				</BaseModal>
			</div>
		</StateCell>
	</Specimen>

	<Specimen
		file="src/lib/features/support/ui/SupportCardModal.svelte"
		provenance="real"
		note="QR-донаты: реальный SupportCardModal с qrValue/copyValue; Telegram — centerLogo=gram, Ethereum — flat/light + network + coins; inline modal=false + portalProps.disabled"
	>
		<div class="ub-state-grid">
			<StateCell state="open · Telegram QR" force={null} provenance="real">
				<div class="ub-inline-modal ub-feature-modal-frame">
					<SupportCardModal
						open={true}
						modal={false}
						portalProps={{ disabled: true }}
						qrValue={telegramAddress}
						copyValue={telegramAddress}
						copyLabel={strings.broadcasts.qrCopyAddressLabel}
						title="Telegram"
						hint={strings.broadcasts.qrAddressHint}
						colorFrom="#0b84ff"
						colorMid="#2d9cff"
						colorEnd="#087cf5"
						colorTo="#2d9cff"
						accent="#55b7ff"
						marqueeRepeat={2}
						centerLogo="gram"
					/>
				</div>
			</StateCell>
			<StateCell state="open · Ethereum QR" force={null} provenance="real">
				<div class="ub-inline-modal ub-feature-modal-frame">
					<SupportCardModal
						open={true}
						modal={false}
						portalProps={{ disabled: true }}
						qrValue={ethereumWallet.address}
						copyValue={ethereumWallet.address}
						copyLabel={strings.broadcasts.qrCopyAddressLabel}
						title={CRYPTO_NETWORK_LABELS[ethereumWallet.network]}
						hint={strings.broadcasts.qrWalletHint}
						colorFrom={ethPalette.card}
						colorMid={ethPalette.card}
						colorTo={ethPalette.card}
						accent={ethPalette.accent}
						flat={true}
						light={true}
						marqueeRepeat={2}
						coins={ethereumWallet.coins}
						centerLogo="network"
						network={ethereumWallet.network}
					/>
				</div>
			</StateCell>
		</div>
	</Specimen>

	<Specimen
		file="src/lib/features/admin/ui/users/AdminUsersPage.svelte"
		provenance="mock"
		note="loading/error/disabled формы grant: Button + Loader2, role=alert баннер, aria-busy"
	>
		<div class="ub-state-row">
			<StateCell state="default" force={null} provenance="real">
				<Button type="button" size="sm">{adminStrings.usersGrantDaysBtnPrefix}30 дней</Button>
			</StateCell>
			<StateCell state="loading" provenance="mock">
				<Button type="button" size="sm" disabled aria-busy="true">
					<Loader2 class="h-4 w-4 animate-spin" />
					{strings.common.saving}
				</Button>
			</StateCell>
			<StateCell state="disabled" provenance="real">
				<Button type="button" size="sm" disabled
					>{adminStrings.usersGrantDaysBtnPrefix}0 дней</Button
				>
			</StateCell>
			<StateCell state="error" provenance="mock">
				<div class="w-[340px] space-y-2">
					<div
						role="alert"
						class="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive"
					>
						<CircleAlert class="mt-0.5 h-4 w-4 shrink-0" />
						<span>{adminStrings.serverRetryError}</span>
					</div>
					<div class="flex items-center gap-2">
						<Button type="button" size="sm">
							{adminStrings.usersGrantDaysBtnPrefix}30 дней
						</Button>
						<Button type="button" size="sm" variant="outline">{strings.common.cancel}</Button>
					</div>
				</div>
			</StateCell>
		</div>
	</Specimen>

	<Specimen
		file="src/lib/features/broadcasts/ui/list-parts/BroadcastsListHero.svelte"
		provenance="real"
		note="w18 broadcast-list: hero списка трансляций — счётчики live/scheduled/replays; props — demo-счётчики 1/1/1, строки из strings.broadcasts"
	>
		<StateCell state="default · live 1 · scheduled 1 · replay 1" provenance="real">
			<BroadcastListCases part="hero" />
		</StateCell>
	</Specimen>

	<Specimen
		file="src/lib/features/broadcasts/ui/list-parts/BroadcastListSection.svelte"
		provenance="real"
		note="w18 broadcast-list: секция списка с реальными BroadcastCard; live — пульсирующая точка и Badge счётчика, scheduled/replay — заголовок, описание и Badge; demo props из broadcast-parts/data"
	>
		<div class="ub-state-grid">
			<StateCell state="live · 1 карточка" provenance="real">
				<BroadcastListCases part="section-live" />
			</StateCell>
			<StateCell state="scheduled · 1 карточка" provenance="real">
				<BroadcastListCases part="section-scheduled" />
			</StateCell>
		</div>
	</Specimen>

	<Specimen
		file="src/lib/features/broadcasts/ui/list-parts/BroadcastsListEmpty.svelte"
		provenance="real"
		note="w18 broadcast-list: пустое состояние списка на примитиве Empty; тексты для поиска, all/mine/scope, demo kind"
	>
		<div class="ub-state-grid">
			<StateCell state="search · ничего не найдено" provenance="real">
				<BroadcastListCases part="empty-search" />
			</StateCell>
			<StateCell state="all · пусто" provenance="real">
				<BroadcastListCases part="empty-all" />
			</StateCell>
		</div>
	</Specimen>

	<Specimen
		file="src/lib/features/broadcasts/ui/list-parts/BroadcastPlaylistEditorRow.svelte"
		provenance="real"
		note="w18 broadcast-list: строка редактора программы с draggable-ручкой, версией озвучки, ↑↓ и удалением; demo row из demoLibrary, обработчики no-op"
	>
		<StateCell state="filled · первая строка" provenance="real">
			<BroadcastListCases part="playlist-row" />
		</StateCell>
	</Specimen>

	<Specimen
		file="src/lib/features/broadcasts/ui/list-parts/ChapterPickerDialogVolume.svelte"
		provenance="real"
		note="w18 broadcast-list: группа тома в диалоге выбора глав — SelectionCheckbox, locked-глава с прогрессом, длительность; demo library"
	>
		<StateCell state="some · выбрано 2, locked 1" provenance="real">
			<BroadcastListCases part="volume-group" />
		</StateCell>
	</Specimen>
	<SettingsCases />
	<SubscriptionCases />
	<ProfileAuthCases />
	<VolumeHeaderCases />
	<VolumeChaptersCases />
	<VolumeTabsCases />
	<VolumePageCases />
	<AdminContentPageCases />
	<AdminContentChapterCases />
	<AdminContentMediaCases />
	<AdminContentDialogsCases />
	<AdminSiteCases />
	<AdminUsersCases />
	<AdminMediaCases />
	<AdminBroadcastsCases />
	<AdminBroadcastAssetsCases />
	<AdminRestAnalyticsCases />
	<AdminRestNotificationsCases />
	<AdminRestSharedCases />
	<SupportBlockCases />
	<SupportModalCases />
	<FeatureBookmarksCases />
	<FeatureContentCases />
	<FeatureShowcaseCases />
	<FeatureMiscCases />
	<RouteShellCases />
	<RouteAdminLegalCases />
	<SharedComplexCases />
	<SharedCommonCases />
	<SharedControlsCases />
</BoardSection>

<style>
	.ub-feature-modal-frame {
		background: linear-gradient(160deg, var(--muted), var(--background));
	}
	.ub-mobile-tab-surface {
		width: 420px;
		max-width: 100%;
		padding: 4px;
		border-radius: 12px;
		border: 1px solid rgb(255 255 255 / 0.15);
		background: linear-gradient(135deg, #0f172a, #1e293b);
		color: white;
	}
</style>
