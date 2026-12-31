import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const layoutCss = readFileSync(new URL('../../../routes/layout.css', import.meta.url), 'utf8');
const appHtmlSource = readFileSync(new URL('../../../app.html', import.meta.url), 'utf8');
const alertSource = readFileSync(new URL('./alert/alert.svelte', import.meta.url), 'utf8');
const cardSource = readFileSync(new URL('./card/card.svelte', import.meta.url), 'utf8');
const cardHeaderSource = readFileSync(
	new URL('./card/card-header.svelte', import.meta.url),
	'utf8'
);
const cardFooterSource = readFileSync(
	new URL('./card/card-footer.svelte', import.meta.url),
	'utf8'
);
const emptySource = readFileSync(new URL('./empty/empty.svelte', import.meta.url), 'utf8');
const emptyMediaSource = readFileSync(
	new URL('./empty/empty-media.svelte', import.meta.url),
	'utf8'
);
const itemSource = readFileSync(new URL('./item/item.svelte', import.meta.url), 'utf8');
const itemMediaSource = readFileSync(new URL('./item/item-media.svelte', import.meta.url), 'utf8');
const skeletonSource = readFileSync(new URL('./skeleton/skeleton.svelte', import.meta.url), 'utf8');
const tooltipContentSource = readFileSync(
	new URL('./tooltip/tooltip-content.svelte', import.meta.url),
	'utf8'
);
const accordionTriggerSource = readFileSync(
	new URL('./accordion/accordion-trigger.svelte', import.meta.url),
	'utf8'
);
const dialogContentSource = readFileSync(
	new URL('./dialog/dialog-content.svelte', import.meta.url),
	'utf8'
);
const sheetContentSource = readFileSync(
	new URL('./sheet/sheet-content.svelte', import.meta.url),
	'utf8'
);
const drawerContentSource = readFileSync(
	new URL('./drawer/drawer-content.svelte', import.meta.url),
	'utf8'
);
const bottomDrawerSource = readFileSync(
	new URL('./drawer/bottom-drawer.svelte', import.meta.url),
	'utf8'
);
const lightboxCaptionSource = readFileSync(
	new URL('./lightbox/LightboxCaption.svelte', import.meta.url),
	'utf8'
);
const imageLightboxSource = readFileSync(
	new URL('./lightbox/ImageLightbox.svelte', import.meta.url),
	'utf8'
);
const breadcrumbLinkSource = readFileSync(
	new URL('./breadcrumb/breadcrumb-link.svelte', import.meta.url),
	'utf8'
);
const breadcrumbTrailSource = readFileSync(
	new URL('../../widgets/layout/parts/BreadcrumbTrail.svelte', import.meta.url),
	'utf8'
);
const appBreadcrumbsSource = readFileSync(
	new URL('../../widgets/layout/AppBreadcrumbs.svelte', import.meta.url),
	'utf8'
);
const mobileHeaderSource = readFileSync(
	new URL('../../widgets/header/parts/MobileHeader.svelte', import.meta.url),
	'utf8'
);
const scrollVisibilitySource = readFileSync(
	new URL('../lib/scroll-visibility.ts', import.meta.url),
	'utf8'
);
const adminNavBarSource = readFileSync(
	new URL('../../features/admin/ui/shell-parts/AdminNavBar.svelte', import.meta.url),
	'utf8'
);
const adminShellSource = readFileSync(
	new URL('../../features/admin/ui/shell-parts/AdminShell.svelte', import.meta.url),
	'utf8'
);
const appNavigationSource = readFileSync(
	new URL('../../widgets/header/AppNavigation.svelte', import.meta.url),
	'utf8'
);
const rootLayoutSource = readFileSync(
	new URL('../../../routes/+layout.svelte', import.meta.url),
	'utf8'
);
const modalChromeSource = readFileSync(
	new URL('./overlay/modal-chrome.ts', import.meta.url),
	'utf8'
);
const bookCardBaseSource = readFileSync(
	new URL('../../features/volume/ui/page-parts/BookCardBase.svelte', import.meta.url),
	'utf8'
);
const bookVolumeCardSource = readFileSync(
	new URL('../../features/volume/ui/page-parts/BookVolumeCard.svelte', import.meta.url),
	'utf8'
);
const booksCatalogGridSource = readFileSync(
	new URL('../../features/volume/ui/page-parts/BooksCatalogGrid.svelte', import.meta.url),
	'utf8'
);
const bookItemHoverPreviewSource = readFileSync(
	new URL('../../features/volume/ui/page-parts/BookItemHoverPreview.svelte', import.meta.url),
	'utf8'
);
const bookHoverPreviewControllerSource = readFileSync(
	new URL(
		'../../features/volume/ui/page-parts/book-hover-preview-controller.svelte.ts',
		import.meta.url
	),
	'utf8'
);
const booksCatalogSectionSource = readFileSync(
	new URL('../../features/volume/ui/page-parts/BooksCatalogSection.svelte', import.meta.url),
	'utf8'
);
const bookVolumesGridSource = readFileSync(
	new URL('../../features/volume/ui/page-parts/BookVolumesGrid.svelte', import.meta.url),
	'utf8'
);
const bookIndexPageSource = readFileSync(
	new URL('../../features/volume/ui/BookPage.svelte', import.meta.url),
	'utf8'
);
const bookMetricBadgesSource = readFileSync(
	new URL('../../features/volume/ui/page-parts/BookMetricBadges.svelte', import.meta.url),
	'utf8'
);
const serverBooksPageSource = readFileSync(
	new URL('../../server/books-page.ts', import.meta.url),
	'utf8'
);
const pageHeaderSource = readFileSync(
	new URL('./page-header/page-header.svelte', import.meta.url),
	'utf8'
);
const showcaseItemSource = readFileSync(
	new URL('../../features/showcase/ui/ShowcaseItem.svelte', import.meta.url),
	'utf8'
);
const showcaseBackgroundSource = readFileSync(
	new URL('../../features/showcase/ui/ShowcaseBackground.svelte', import.meta.url),
	'utf8'
);
const showcaseBackgroundSlideSource = readFileSync(
	new URL(
		'../../features/showcase/ui/showcase-parts/ShowcaseBackgroundSlide.svelte',
		import.meta.url
	),
	'utf8'
);
const bookmarksFilterBarSource = readFileSync(
	new URL('../../features/bookmarks/ui/bookmark-parts/BookmarksFilterBar.svelte', import.meta.url),
	'utf8'
);
const momentProposalFiltersSource = readFileSync(
	new URL('../../features/profile/ui/parts/MomentProposalFilters.svelte', import.meta.url),
	'utf8'
);
const cardReuseSources = [
	'../../features/bookmarks/ui/bookmark-parts/BookmarksFilterBar.svelte',
	'../../features/profile/ui/parts/MomentProposalFilters.svelte',
	'../../features/profile/ui/parts/ProfileAccountCard.svelte',
	'../../features/settings/ui/parts/SettingsSidebar.svelte',
	'../../features/admin/ui/site/site-parts/SupportBankCard.svelte',
	'../../features/admin/ui/content/page-parts/ContentBookCard.svelte',
	'../../features/admin/ui/content/HomeMediaPositionEditor.svelte',
	'../../features/bookmarks/ui/bookmark-parts/ClipPlayerCard.svelte',
	'../../features/downloads/ui/parts/ReplayOfflineSection.svelte'
].map((path) => readFileSync(new URL(path, import.meta.url), 'utf8'));
const adminPageHeaderConsumers = [
	'../../features/admin/ui/analytics/AdminAnalyticsPage.svelte',
	'../../features/admin/ui/broadcasts/AdminBroadcastAssetsPage.svelte',
	'../../features/admin/ui/broadcasts/AdminBroadcastsPage.svelte',
	'../../features/admin/ui/content/AdminContentPage.svelte',
	'../../features/admin/ui/errors/AdminErrorsPage.svelte',
	'../../features/admin/ui/home/AdminHomePage.svelte',
	'../../features/admin/ui/media/AdminMediaPage.svelte',
	'../../features/admin/ui/moments/AdminMomentsPage.svelte',
	'../../features/admin/ui/notifications/AdminNotificationsPage.svelte',
	'../../features/admin/ui/site/AdminSitePage.svelte',
	'../../features/admin/ui/subscriptions/AdminSubscriptionsPage.svelte',
	'../../features/admin/ui/users/AdminUserIntegrationsPage.svelte',
	'../../features/admin/ui/users/AdminUsersPage.svelte'
].map((path) => readFileSync(new URL(path, import.meta.url), 'utf8'));
const legacyAdminPageHeaders = [
	'analytics/analytics-parts/AnalyticsPageHeader.svelte',
	'broadcasts/broadcast-asset-parts/AssetsPageHeader.svelte',
	'broadcasts/broadcast-parts/AdminBroadcastNewHeader.svelte',
	'broadcasts/broadcast-parts/AdminBroadcastsHeader.svelte',
	'content/page-parts/ContentPageHeader.svelte',
	'errors/errors-parts/ErrorsPageHeader.svelte',
	'media/media-parts/MediaPageHeader.svelte',
	'moments/moment-parts/AdminMomentsHeader.svelte',
	'notifications/notification-parts/AdminNotificationsHeader.svelte',
	'site/site-parts/SitePageHeader.svelte',
	'subscriptions/subscription-parts/AdminSubscriptionsHeader.svelte',
	'users/users-parts/AdminIntegrationsHeader.svelte',
	'users/users-parts/AdminUsersHeader.svelte'
].map((path) => new URL('../../features/admin/ui/' + path, import.meta.url));
const adminHomePageSource = readFileSync(
	new URL('../../features/admin/ui/home/AdminHomePage.svelte', import.meta.url),
	'utf8'
);
const tableHeadSource = readFileSync(new URL('./table/table-head.svelte', import.meta.url), 'utf8');
const tableRowSource = readFileSync(new URL('./table/table-row.svelte', import.meta.url), 'utf8');
const adminBroadcastsPageSource = readFileSync(
	new URL('../../features/admin/ui/broadcasts/AdminBroadcastsPage.svelte', import.meta.url),
	'utf8'
);
const adminUsersResultsSource = readFileSync(
	new URL(
		'../../features/admin/ui/users/users-parts/AdminUsersResultsCard.svelte',
		import.meta.url
	),
	'utf8'
);
const segmentedControlSource = readFileSync(
	new URL('./segmented-control/segmented-control.svelte', import.meta.url),
	'utf8'
);
const bookVolumePageSource = readFileSync(
	new URL('../../features/volume/ui/BookVolumePage.svelte', import.meta.url),
	'utf8'
);
const calendar = readFileSync(
	new URL('./date-time-picker-parts/DateTimePickerCalendar.svelte', import.meta.url),
	'utf8'
);
const timeColumn = readFileSync(
	new URL('./date-time-picker-parts/DateTimePickerTimeColumn.svelte', import.meta.url),
	'utf8'
);
const adScheduleFields = readFileSync(
	new URL('../../features/admin/ui/ads/ad-schedule-parts/AdScheduleFields.svelte', import.meta.url),
	'utf8'
);
const adminBroadcastFormFields = readFileSync(
	new URL(
		'../../features/admin/ui/broadcasts/broadcast-parts/AdminBroadcastFormFields.svelte',
		import.meta.url
	),
	'utf8'
);
const adminBroadcastScheduleField = readFileSync(
	new URL(
		'../../features/admin/ui/broadcasts/broadcast-parts/AdminBroadcastScheduleField.svelte',
		import.meta.url
	),
	'utf8'
);
const fieldClasses = readFileSync(new URL('./field-classes.ts', import.meta.url), 'utf8');
const inputSource = readFileSync(new URL('./input/input.svelte', import.meta.url), 'utf8');
const selectTriggerSource = readFileSync(
	new URL('./select/select-trigger.svelte', import.meta.url),
	'utf8'
);
const selectFieldSource = readFileSync(
	new URL('./select-field/select-field.svelte', import.meta.url),
	'utf8'
);
const tabsSource = readFileSync(new URL('./tabs/tabs.svelte', import.meta.url), 'utf8');
const buttonSource = readFileSync(new URL('./button/button.svelte', import.meta.url), 'utf8');
const dropdownContentSource = readFileSync(
	new URL('./dropdown-menu/dropdown-menu-content.svelte', import.meta.url),
	'utf8'
);
const dropdownItemSource = readFileSync(
	new URL('./dropdown-menu/dropdown-menu-item.svelte', import.meta.url),
	'utf8'
);
const dropdownTriggerSource = readFileSync(
	new URL('./dropdown-menu/dropdown-menu-trigger.svelte', import.meta.url),
	'utf8'
);
const viewModeSwitchSource = readFileSync(
	new URL('./view-mode-switch/view-mode-switch.svelte', import.meta.url),
	'utf8'
);
const mediaToolbarSource = readFileSync(
	new URL('../../features/admin/ui/media/media-parts/MediaLibraryToolbar.svelte', import.meta.url),
	'utf8'
);
const bookVolumesHeaderSource = readFileSync(
	new URL('../../features/volume/ui/page-parts/BookVolumesHeader.svelte', import.meta.url),
	'utf8'
);
const textareaSource = readFileSync(new URL('./textarea/textarea.svelte', import.meta.url), 'utf8');
const dateTimeFieldSource = readFileSync(
	new URL('./date-time-picker-parts/DateTimePickerField.svelte', import.meta.url),
	'utf8'
);
const sliderSource = readFileSync(new URL('./slider/slider.svelte', import.meta.url), 'utf8');
const timePanelSource = readFileSync(
	new URL('./date-time-picker-parts/DateTimePickerTimePanel.svelte', import.meta.url),
	'utf8'
);
const dateTimeFooterSource = readFileSync(
	new URL('./date-time-picker-parts/DateTimePickerFooter.svelte', import.meta.url),
	'utf8'
);
const searchSource = readFileSync(new URL('./search/search.svelte', import.meta.url), 'utf8');
const listFilterBarSource = readFileSync(
	new URL('./common/ListFilterBar.svelte', import.meta.url),
	'utf8'
);
const searchUsageSources = [
	'../../features/admin/ui/broadcasts/broadcast-parts/AdminBroadcastsToolbar.svelte',
	'../../features/admin/ui/content/page-parts/ContentSearchBar.svelte',
	'../../features/admin/ui/media/media-parts/MediaLibraryToolbar.svelte',
	'../../features/admin/ui/notifications/notification-parts/NotificationCampaignFilters.svelte',
	'../../features/admin/ui/users/users-parts/AdminUsersFilters.svelte',
	'../../features/bookmarks/ui/bookmark-parts/BookmarksFilterBar.svelte',
	'../../features/broadcasts/ui/chat-parts/EmojiPickerSearch.svelte',
	'../../features/broadcasts/ui/list-parts/BroadcastsListSearch.svelte',
	'../../features/broadcasts/ui/list-parts/PickerSearchField.svelte',
	'../../features/profile/ui/parts/MomentProposalFilters.svelte',
	'../../features/volume/ui/tab-parts/BookmarksToolbar.svelte',
	'./common/ListFilterBar.svelte'
].map((path) => readFileSync(new URL(path, import.meta.url), 'utf8'));

describe('UI foundation contracts', () => {
	it('uses shared focus-ring tokens for controls without their own focus-visible style', () => {
		assert.match(layoutCss, /outline: var\(--focus-ring-width\) solid var\(--focus-ring-color\)/);
		assert.match(layoutCss, /outline-offset: var\(--focus-ring-offset\)/);
		assert.match(layoutCss, /:not\(\[class\*='focus-visible'\]\):focus-visible/);
	});

	it('blocks pointer events and hover for disabled controls', () => {
		assert.match(layoutCss, /\[role='link'\]/);
		assert.match(layoutCss, /\blabel,/);
		assert.match(
			layoutCss,
			/:disabled, \[aria-disabled='true'\], \[data-disabled\]\)\s*\{\s*pointer-events:\s*none;/
		);
	});

	it('keeps compact date-time picker targets at least 44px', () => {
		assert.doesNotMatch(calendar, /max-sm:h-7/);
		assert.match(calendar, /max-sm:h-11 max-sm:w-11/);
		assert.match(calendar, /flex h-9[^']*max-sm:h-11/);
		assert.match(timeColumn, /flex h-8[^']*max-sm:min-h-11/);
		assert.match(timeColumn, /rounded-full/);
	});

	it('keeps single-line form controls on the same 32/44px height and Tabs padding rhythm', () => {
		assert.match(fieldClasses, /export const formControlHeightClass = 'h-8 max-sm:h-11'/);
		assert.match(inputSource, /formControlHeightClass/);
		assert.match(selectTriggerSource, /formControlHeightClass/);
		assert.doesNotMatch(selectTriggerSource, /data-\[size=default\]:h-9/);
		assert.match(tabsSource, /max-sm:min-h-11/);
		assert.match(selectFieldSource, /py-1\.5/);
		assert.match(selectFieldSource, /border-0/);
		assert.match(selectFieldSource, /ring-1/);
		assert.match(selectFieldSource, /ring-border\/70/);
	});

	it('applies the Tabs pill language to Button, Input and DropdownMenu base components', () => {
		assert.match(buttonSource, /rounded-full border border-transparent/);
		assert.match(buttonSource, /h-8 gap-1\.5 px-3\.5/);
		assert.match(inputSource, /rounded-full/);
		assert.match(inputSource, /ring-input/);
		assert.match(dropdownContentSource, /rounded-\[1\.25rem\]/);
		assert.match(dropdownContentSource, /max-sm:rounded-\[1\.625rem\]/);
		assert.match(dropdownItemSource, /rounded-full px-3 py-1\.5/);
		assert.match(dropdownTriggerSource, /data-\[state=open\]:bg-primary/);
	});

	it('renders one instant toggle button for exactly two view modes on every screen', () => {
		assert.match(viewModeSwitchSource, /items\.length === 2/);
		assert.match(viewModeSwitchSource, /data-view-mode-toggle/);
		const binary = viewModeSwitchSource.slice(
			viewModeSwitchSource.indexOf('{#if binaryNext}'),
			viewModeSwitchSource.indexOf('{:else if compact}')
		);
		assert.match(binary, /aria-label=\{binaryAriaLabel\}/);
		assert.doesNotMatch(binary, /aria-haspopup|BottomDrawer/);
	});

	it('uses shared ViewModeSwitch for view modes and Switch for the unused-only filter', () => {
		assert.match(viewModeSwitchSource, /aria-pressed=\{active\}/);
		assert.match(viewModeSwitchSource, /max-sm:h-11 max-sm:w-11/);
		assert.match(mediaToolbarSource, /<ViewModeSwitch/);
		assert.match(mediaToolbarSource, /<Switch/);
		assert.match(mediaToolbarSource, /id="media-unused-only"/);
		assert.match(bookVolumesHeaderSource, /<ViewModeSwitch/);
	});

	it('aligns remaining form controls and gives the slider thumb a 44px hit area', () => {
		assert.match(textareaSource, /rounded-\[1\.25rem\]/);
		assert.match(textareaSource, /ring-input/);
		assert.match(dateTimeFieldSource, /\bh-8\b/);
		assert.match(dateTimeFieldSource, /max-sm:h-11/);
		assert.match(dateTimeFieldSource, /rounded-full/);
		assert.match(sliderSource, /before:-inset-\[15px\]/);
	});

	it('uses the shared Search component for all search and filter fields', () => {
		assert.match(searchSource, /type="search"/);
		assert.match(searchSource, /<search\b/);
		assert.doesNotMatch(searchSource, /<Input\b/);
		assert.match(searchSource, /aria-label={ariaLabel}/);
		assert.match(searchSource, /data-slot="search"/);
		assert.match(searchSource, /onClear/);
		assert.match(searchSource, /max-sm:h-11 max-sm:w-11/);
		for (const source of searchUsageSources) {
			assert.match(source, /\$lib\/shared\/ui\/search/);
		}
	});

	it('keeps the nearest action beside the date-time chip in the footer, not the time panel', () => {
		assert.doesNotMatch(timePanelSource, /nearestBtn|nowBtn/);
		assert.match(dateTimeFooterSource, /nearestBtn/);
		assert.match(dateTimeFooterSource, /onnow/);
		assert.match(dateTimeFooterSource, /mode === 'datetime'/);
	});

	it('uses the shared DateTimePicker for admin ad-schedule time-of-day fields', () => {
		assert.doesNotMatch(adScheduleFields, /\bInput\b/);
		assert.doesNotMatch(adScheduleFields, /type="time"/);
		assert.equal(adScheduleFields.match(/mode="time"/g)?.length, 2);
	});

	it('keeps past dates disabled by default in admin broadcast scheduling wrappers', () => {
		assert.match(adminBroadcastFormFields, /disallowPast = true/);
		assert.match(adminBroadcastScheduleField, /disallowPast = true/);
	});

	it('keeps Alert one generic primitive with a 20px surface and semantic variants', () => {
		assert.match(alertSource, /rounded-\[1\.25rem\]/);
		assert.match(alertSource, /defaultVariants/);
		for (const variant of ['info', 'success', 'warning', 'error']) {
			assert.match(alertSource, new RegExp(variant + ':'));
		}
		for (const wrapper of [
			'../../features/admin/ui/broadcasts/broadcast-parts/BroadcastFormError.svelte',
			'../../features/admin/ui/content/dialog-parts/DialogErrorAlert.svelte',
			'../../features/admin/ui/media/media-parts/MediaLibraryError.svelte',
			'../../features/admin/ui/users/users-parts/AdminIntegrationNotice.svelte'
		]) {
			assert.equal(existsSync(new URL(wrapper, import.meta.url)), false, wrapper);
		}
	});

	it('keeps Card, Empty, Item, Skeleton and Tooltip on the shared 20px surface scale', () => {
		for (const source of [
			cardSource,
			cardHeaderSource,
			cardFooterSource,
			emptySource,
			itemSource,
			skeletonSource,
			tooltipContentSource
		]) {
			assert.match(source, /rounded(?:-[tb])?-\[1\.25rem\]/);
		}
		assert.doesNotMatch(emptySource, /border-dashed/);
		assert.match(emptySource, /action\?: Snippet/);
		assert.match(emptySource, /data-slot="empty-action"/);
		assert.match(emptyMediaSource, /rounded-full/);
		assert.match(itemMediaSource, /rounded-xl/);
		assert.match(tooltipContentSource, /px-3\.5 py-1\.5/);
	});

	it('keeps the remaining overlay and navigation primitives on the shared 20px language', () => {
		assert.match(accordionTriggerSource, /rounded-\[1\.25rem\]/);
		assert.match(accordionTriggerSource, /hover:bg-muted\/50/);
		assert.match(dialogContentSource, /rounded-\[1\.25rem\]/);
		assert.match(sheetContentSource, /data-\[side=bottom\]:rounded-t-\[1\.25rem\]/);
		assert.match(
			drawerContentSource,
			/data-\[vaul-drawer-direction=bottom\]:rounded-t-\[1\.25rem\]/
		);
		assert.match(bottomDrawerSource, /rounded-t-\[1\.25rem\]/);
		assert.match(lightboxCaptionSource, /rounded-\[1\.25rem\]/);
		assert.match(breadcrumbLinkSource, /rounded-full/);
		assert.match(tableHeadSource, /text-xs/);
		assert.match(tableRowSource, /last:border-b-0/);
	});

	it('reuses one PaginationBar and one ImageLightbox without entity wrappers', () => {
		assert.match(adminBroadcastsPageSource, /<PaginationBar/);
		assert.match(adminUsersResultsSource, /<PaginationBar/);
		assert.match(imageLightboxSource, /getImageUrlCandidates/);
		assert.match(imageLightboxSource, /reportUnavailableMedia/);
		for (const wrapper of [
			'../../features/admin/ui/broadcasts/broadcast-parts/AdminBroadcastsPaginationBar.svelte',
			'../../features/admin/ui/users/users-parts/AdminUsersPagination.svelte',
			'../../features/media/MediaLightbox.svelte'
		]) {
			assert.equal(existsSync(new URL(wrapper, import.meta.url)), false, wrapper);
		}
	});

	it('uses the shared SegmentedControl for the voice version switch', () => {
		assert.match(bookVolumePageSource, /SegmentedControl/);
		assert.match(bookVolumePageSource, /versionSwitchItems/);
		assert.doesNotMatch(bookVolumePageSource, /role="radiogroup"/);
		assert.match(segmentedControlSource, /role="radiogroup"/);
		assert.match(segmentedControlSource, /aria-checked=\{active\}/);
		assert.match(segmentedControlSource, /max-sm:min-h-11/);
		assert.match(segmentedControlSource, /onValueChange/);
		assert.match(segmentedControlSource, /onkeydown/);
	});

	it('uses the shared Button for ListFilterBar chips and reset action', () => {
		assert.match(listFilterBarSource, /import \{ Button \} from '\$lib\/shared\/ui\/button'/);
		assert.match(listFilterBarSource, /variant="secondary"/);
		assert.match(listFilterBarSource, /size="xs"/);
		assert.match(listFilterBarSource, /removeFilterAria/);
		assert.doesNotMatch(listFilterBarSource, /text-\[10px\]/);
		assert.doesNotMatch(listFilterBarSource, /rounded-md border bg-muted\/40/);
	});

	it('keeps breadcrumbs sticky and hidden by the same scroll state as the mobile header', () => {
		assert.match(breadcrumbTrailSource, /sticky/);
		assert.match(breadcrumbTrailSource, /style:translate/);
		assert.match(breadcrumbTrailSource, /calc\(-100% - \$\{topOffset\}px\)/);
		assert.match(breadcrumbTrailSource, /border-b border-transparent/);
		assert.match(breadcrumbTrailSource, /shadow-sm/);
		assert.match(appBreadcrumbsSource, /nextHeaderHidden/);
		assert.match(appBreadcrumbsSource, /data-app-mobile-header/);
		assert.match(appBreadcrumbsSource, /topOffset={headerOffset}/);
		assert.match(mobileHeaderSource, /data-app-mobile-header/);
		assert.match(scrollVisibilitySource, /export function nextHeaderHidden/);
		assert.match(breadcrumbTrailSource, /py-1\.5/);
		assert.match(breadcrumbTrailSource, /sm:min-h-7/);
	});

	it('links the admin navigation bar to breadcrumb chrome and drops the old admin header', () => {
		assert.match(adminNavBarSource, /BREADCRUMB_CHROME_EVENT/);
		assert.match(adminNavBarSource, /data-slot="admin-nav-bar"/);
		assert.match(adminNavBarSource, /chromeHidden/);
		assert.match(adminNavBarSource, /detail\.top \+ detail\.height/);
		assert.match(adminNavBarSource, /style:top/);
		assert.match(adminNavBarSource, /style:translate/);
		assert.match(appBreadcrumbsSource, /BREADCRUMB_CHROME_EVENT/);
		assert.match(appBreadcrumbsSource, /bind:element={trailElement}/);
		assert.equal(
			existsSync(
				new URL('../../features/admin/ui/shell-parts/AdminShellHeader.svelte', import.meta.url)
			),
			false
		);
		assert.match(adminShellSource, /<AdminNavBar/);
		assert.doesNotMatch(adminShellSource, /AdminShellHeader/);
	});

	it('keeps the mobile header free of the sync counter', () => {
		assert.doesNotMatch(mobileHeaderSource, /SyncStatusBadge/);
		assert.doesNotMatch(mobileHeaderSource, /syncHref/);
		assert.doesNotMatch(mobileHeaderSource, /sync\.show/);
	});

	it('uses one chrome surface and puts the scrolled border on the bottommost bar', () => {
		for (const source of [mobileHeaderSource, breadcrumbTrailSource, adminNavBarSource]) {
			assert.match(source, /APP_CHROME_SURFACE_CLASS/);
		}
		assert.match(scrollVisibilitySource, /export const APP_CHROME_SURFACE_CLASS/);
		assert.match(appBreadcrumbsSource, /elevated: breadcrumbElevated/);
		assert.match(appBreadcrumbsSource, /elevated={breadcrumbElevated && !isAdminRoute}/);
		assert.match(appNavigationSource, /elevated=\{y > 10 && page\.url\.pathname === '\/'.*\}/);
		assert.match(adminNavBarSource, /chromeElevated/);
		assert.doesNotMatch(rootLayoutSource, /admin-mobile-chrome/);
		assert.match(rootLayoutSource, /app-navigation-shell contents/);
	});

	it('gives the modal scroll body room for focus rings', () => {
		assert.match(modalChromeSource, /-mx-2 -my-1/);
		assert.match(modalChromeSource, /px-2 py-1/);
		assert.match(modalChromeSource, /overflow-y-auto/);
	});

	it('uses one BookCardBase and hosts volume hover in BookVolumeCard', () => {
		assert.match(bookCardBaseSource, /rounded-\[1\.25rem\]/);
		assert.match(bookCardBaseSource, /hover:-translate-y-0\.5/);
		assert.match(bookCardBaseSource, /previewClass/);
		assert.match(booksCatalogGridSource, /BookCardBase/);
		assert.match(bookVolumeCardSource, /BookCardBase/);
		assert.match(bookVolumeCardSource, /BookItemHoverPreview/);
		assert.match(bookVolumeCardSource, /createBookHoverPreviewController/);
		assert.match(bookHoverPreviewControllerSource, /computeVolumePopupPlacement/);
		assert.match(bookHoverPreviewControllerSource, /isVolumePopupPointer/);
		assert.match(bookVolumesGridSource, /<BookVolumeCard/);
		assert.doesNotMatch(bookVolumesGridSource, /BookVolumeHoverCard/);
		assert.equal(
			existsSync(
				new URL('../../features/volume/ui/page-parts/BookVolumeHoverCard.svelte', import.meta.url)
			),
			false
		);
	});

	it('keeps the book header lean and moves catalog metrics into hover', () => {
		assert.doesNotMatch(bookIndexPageSource, /volumesHeading|<h2/);
		assert.doesNotMatch(
			bookVolumesHeaderSource,
			/BlurhashImage|description|volumeCount|chapterCount|durationSeconds/
		);
		assert.match(bookVolumesHeaderSource, /<SortSelect/);
		assert.match(bookVolumesHeaderSource, /<ViewModeSwitch/);
		assert.doesNotMatch(booksCatalogGridSource, /ArrowUpRight|padStart|catalogOpenBook|pluralRu/);
		assert.match(booksCatalogGridSource, /BookItemHoverPreview/);
		assert.match(bookItemHoverPreviewSource, /BookMetricBadges/);
		assert.match(bookItemHoverPreviewSource, /previewExpandDescription/);
		assert.match(bookItemHoverPreviewSource, /BottomDrawer/);
		assert.match(bookHoverPreviewControllerSource, /longPressTimer/);
		assert.match(bookHoverPreviewControllerSource, /computeVolumePopupPlacement/);
		assert.match(booksCatalogGridSource, /onpointerenter/);
		assert.match(booksCatalogGridSource, /onpointerleave/);
		assert.match(booksCatalogGridSource, /hover\.placement/);
		assert.doesNotMatch(booksCatalogGridSource, /bookFallbackDescription/);
		assert.match(bookItemHoverPreviewSource, /description/);
		assert.match(booksCatalogGridSource, /flex flex-1 items-center p-4/);
		assert.doesNotMatch(booksCatalogSectionSource, /totalVolumes|totalChapters|pluralRu/);
		assert.match(
			booksCatalogSectionSource,
			/<h1 class="type-page-title">\{strings\.nav\.catalog\}<\/h1>/
		);
		assert.match(bookMetricBadgesSource, /formatStatNumber/);
		for (const field of [
			'likesCount',
			'bookmarksCount',
			'illustrationsCount',
			'momentsCount',
			'durationSeconds'
		]) {
			assert.match(serverBooksPageSource, new RegExp(field));
		}
	});

	it('uses one shared PageHeader across admin pages without entity header wrappers', () => {
		assert.match(pageHeaderSource, /title: string/);
		assert.match(pageHeaderSource, /icon\?: Component/);
		assert.match(pageHeaderSource, /children\?: Snippet/);
		assert.match(pageHeaderSource, /sm:flex-row/);
		for (const source of adminPageHeaderConsumers) {
			assert.match(source, /PageHeader/);
			assert.doesNotMatch(source, /\w+PageHeader/);
		}
		for (const file of legacyAdminPageHeaders) {
			assert.equal(existsSync(file), false, file.pathname);
		}
		assert.doesNotMatch(adminHomePageSource, /overviewSubtitle/);
	});

	it('keeps the showcase background overlay fixed while the slide copy scrolls without a counter', () => {
		assert.doesNotMatch(showcaseItemSource, /bg-linear-to-t|padStart\(2/);
		assert.match(showcaseItemSource, /showcase-content/);
		assert.match(showcaseItemSource, /<Button/);
		assert.match(showcaseBackgroundSource, /bg-linear-to-t/);
		assert.match(showcaseBackgroundSource, /absolute inset-0/);
	});

	it('plays every showcase video from the global preference, independent of the active slide', () => {
		assert.doesNotMatch(showcaseBackgroundSlideSource, /videoActive/);
		assert.match(
			showcaseBackgroundSlideSource,
			/use:autoplayVideo=\{isVideoPlaying && videoReady\}/
		);
		assert.match(showcaseBackgroundSlideSource, /preload=\{isVideoPlaying \? 'auto' : 'none'\}/);
		assert.match(showcaseBackgroundSource, /books\.forEach\(\(book, index\) =>/);
		assert.match(showcaseBackgroundSource, /books\.entries\(\)/);
		assert.doesNotMatch(showcaseBackgroundSource, /books\[currentIndex\]|currentIndex === index/);
	});

	it('reserves the lazy GlobalPlayer strip before the home showcase paints', () => {
		assert.match(appHtmlSource, /audio:ui:store/);
		assert.match(appHtmlSource, /audio-queue-reserved/);
		assert.match(layoutCss, /--global-player-height/);
		assert.match(layoutCss, /audio-queue-reserved/);
		assert.match(layoutCss, /:not\(:has\(\+ \.global-audio-player\)\)/);
		assert.match(layoutCss, /margin-bottom: var\(--global-player-height\)/);
	});

	it('reuses shared Card for hand-rolled content card surfaces', () => {
		for (const source of cardReuseSources) {
			assert.match(source, /from '\$lib\/shared\/ui\/card'/);
			assert.match(source, /<Card[\s>]/);
		}
		assert.match(bookmarksFilterBarSource, /<Card class="mb-6 gap-2\.5 overflow-visible p-4">/);
		assert.doesNotMatch(
			bookmarksFilterBarSource,
			/rounded-2xl border border-border\/60 bg-card\/60 p-4/
		);
		assert.match(momentProposalFiltersSource, /<Card class="mt-6 gap-0 p-4 sm:p-6">/);
	});

	it('uses one protected-route list for server guard and SPA auth prompt', () => {
		const hooks = readFileSync(new URL('../../../hooks.server.ts', import.meta.url), 'utf8');
		const rootLayout = readFileSync(
			new URL('../../app/root-layout.svelte.ts', import.meta.url),
			'utf8'
		);
		const layout = readFileSync(new URL('../../../routes/+layout.svelte', import.meta.url), 'utf8');
		const authPage = readFileSync(
			new URL('../../features/auth/ui/AuthPage.svelte', import.meta.url),
			'utf8'
		);
		const authModal = readFileSync(
			new URL('../../features/auth/ui/ProtectedRouteAuthModal.svelte', import.meta.url),
			'utf8'
		);
		const authPanel = readFileSync(
			new URL('../../features/auth/ui/parts/AuthSignInPanel.svelte', import.meta.url),
			'utf8'
		);
		const nav = readFileSync(
			new URL('../../widgets/header/AppNavigation.svelte', import.meta.url),
			'utf8'
		);
		assert.match(hooks, /isServerProtectedRoute/);
		assert.doesNotMatch(hooks, /PROTECTED_PAGES/);
		assert.match(rootLayout, /beforeNavigate\(\(navigation\)/);
		assert.match(rootLayout, /navigation\.cancel\(\)/);
		assert.match(rootLayout, /to\.url\.pathname \+ to\.url\.search \+ to\.url\.hash/);
		assert.match(rootLayout, /window\.location\.assign\(target\)/);
		assert.match(layout, /ProtectedRouteAuthModal/);
		assert.match(authPage, /AuthSignInPanel/);
		assert.match(authModal, /AuthSignInPanel/);
		assert.match(authPanel, /callbackURL: new URL\(returnTo/);
		assert.match(nav, /\.\.\.\(session\.user\s*\?\s*\[/);
	});
});
