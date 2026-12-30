import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';

const read = (path: URL) => fs.readFileSync(path, 'utf8');
const scheduleSource = read(
	new URL('../../../features/broadcasts/ui/BroadcastScheduleLevel.svelte', import.meta.url)
);
const navigatorSource = read(new URL('./AdaptiveNavigator.svelte', import.meta.url));
const stackSource = read(new URL('../drawer/adaptive-drawer-stack.svelte', import.meta.url));
const drawerBaseSource = read(new URL('../drawer/drawer-base.svelte', import.meta.url));
const adaptiveLayerSource = read(
	new URL('../drawer/adaptive-drawer-layer.svelte', import.meta.url)
);
const playerDrawerSource = read(
	new URL(
		'../../../widgets/audio-player/ui/global-parts/GlobalPlayerDrawer.svelte',
		import.meta.url
	)
);
const listPageSource = read(
	new URL('../../../features/broadcasts/ui/BroadcastsListPage.svelte', import.meta.url)
);

describe('adaptive navigation FSD contracts', () => {
	it('keeps the date-time content widget independent from overlays and navigator', () => {
		assert.doesNotMatch(
			scheduleSource,
			/\$lib\/shared\/ui\/(drawer|overlay|date-time-picker\.svelte)/
		);
		assert.doesNotMatch(scheduleSource, /adaptive-navigation|BottomDrawer|BaseModal/);
	});

	it('keeps overlay stacks free of broadcast domain code', () => {
		assert.doesNotMatch(stackSource, /features\/broadcasts|entities\/broadcast/);
		assert.doesNotMatch(navigatorSource, /broadcasts?\b|volume/i);
	});

	it('makes every navigator level explicitly declare both presentations in the create flow', () => {
		const flow = read(
			new URL('../../../features/broadcasts/ui/BroadcastCreateEditFlow.svelte', import.meta.url)
		);
		assert.match(
			flow,
			/id: 'details'[\s\S]*?mobile: \{ presentation: 'replace'(?:, height: 'full')? \}[\s\S]*?desktop: \{ presentation: 'tab' \}/
		);
		assert.match(
			flow,
			/id: 'schedule'[\s\S]*?mobile: \{ presentation: 'stack' \}[\s\S]*?desktop: \{ presentation: 'modal' \}/
		);
		assert.doesNotMatch(flow, /openDrawerOnNewLevel|newDrawerPerLevel|drawerLevelSwitch/);
	});

	it('uses the same independent navigation component for mobile and desktop modes', () => {
		assert.match(navigatorSource, /subscribeCompactViewport/);
		assert.match(navigatorSource, /AdaptiveDrawerStack/);
		assert.match(navigatorSource, /<Tabs/);
		assert.match(navigatorSource, /<BaseModal/);
	});

	it('uses the same DrawerBase for adaptive layers and the player drawer', () => {
		assert.match(adaptiveLayerSource, /from '\.\/drawer-base\.svelte'/);
		assert.match(playerDrawerSource, /<Drawer\.DrawerBase/);
		assert.match(playerDrawerSource, /height="full"/);
		assert.match(playerDrawerSource, /showCloseButton=\{false\}/);
	});

	it('only arms the dirty guard after actual user interaction', () => {
		assert.match(navigatorSource, /interactedSinceOpen/);
		assert.match(navigatorSource, /forceDirty && interactedSinceOpen/);
		assert.match(navigatorSource, /<svelte:window oninput=\{handleUserFieldChange\}/);
		assert.doesNotMatch(navigatorSource, /if \(forceDirty\) dirty = true/);
	});

	it('supports auto/full height, optional close and optional sticky footer on DrawerBase', () => {
		assert.match(drawerBaseSource, /export type DrawerHeight = 'auto' \| 'full'/);
		assert.match(drawerBaseSource, /height\?: DrawerHeight/);
		assert.match(drawerBaseSource, /showCloseButton\?: boolean/);
		assert.match(drawerBaseSource, /stickyFooter\?: boolean/);
		assert.match(drawerBaseSource, /mx-\[-0\.5rem\] my-\[-0\.25rem\]/);
		assert.match(drawerBaseSource, /overflow-y-auto/);
	});

	it('moves create-flow action buttons into pinned NavItem footer slots', () => {
		const flow = read(
			new URL('../../../features/broadcasts/ui/BroadcastCreateEditFlow.svelte', import.meta.url)
		);
		assert.match(flow, /\{#snippet detailsFooter/);
		assert.match(flow, /footer: detailsFooter/);
		assert.match(flow, /footer: reviewFooter/);
	});

	it('keeps one drawer instance while create options load', () => {
		const flow = read(
			new URL('../../../features/broadcasts/ui/BroadcastCreateEditFlow.svelte', import.meta.url)
		);
		assert.match(flow, /data: BroadcastsNewPageData \| null/);
		assert.match(flow, /loading\?: boolean/);
		assert.match(flow, /error\?: string/);
		assert.match(flow, /BroadcastFormSkeleton/);
		assert.match(flow, /drawer-surface-body/);
		assert.doesNotMatch(listPageSource, /BroadcastCreateDrawer/);
		assert.match(listPageSource, /loading=\{createLoading\}/);
	});

	it('clips the drawer root horizontally without hiding focus rings', () => {
		assert.match(drawerBaseSource, /overflow-clip/);
		assert.doesNotMatch(drawerBaseSource, /overflow-x-clip/);
		assert.match(stackSource, /DrawerPrimitive\.Portal/);
		assert.match(stackSource, /DrawerPrimitive\.Root/);
	});

	it('slides replace content across the full width and gives header a Chrome-safe radius', () => {
		assert.doesNotMatch(navigatorSource, /direction \* 36/);
		assert.match(navigatorSource, /'100%'/);
		assert.match(drawerBaseSource, /rounded-t-\[1\.25rem\]/);
	});

	it('does not nest a clipped scroll container inside CoverGallery', () => {
		const gallery = read(
			new URL('../../../features/broadcasts/ui/CoverGallery.svelte', import.meta.url)
		);
		assert.doesNotMatch(gallery, /max-h-72/);
		assert.doesNotMatch(gallery, /overflow-y-auto/);
	});

	it('hides the drawer scrollbar that overlapped field content', () => {
		assert.match(drawerBaseSource, /\[scrollbar-width:none\]/);
	});
	it('switches desktop broadcast wizard steps without flying the page content', () => {
		const desktopStart = navigatorSource.indexOf('{#if open && !compact}');
		const start = navigatorSource.indexOf("{#if desktopVariant === 'wizard'}", desktopStart);
		const end = navigatorSource.indexOf('{:else}', start);
		const wizard = navigatorSource.slice(start, end);
		assert.ok(desktopStart >= 0 && start > desktopStart && end > start);
		assert.match(wizard, /data-nav-content/);
		assert.doesNotMatch(wizard, /in:fly|out:flyOutAbsolute/);
	});

	it('also switches compact wizard steps without sliding the content', () => {
		const start = navigatorSource.indexOf("{#if desktopVariant === 'wizard'}");
		const end = navigatorSource.indexOf('{:else}', start);
		const compactWizard = navigatorSource.slice(start, end);
		assert.ok(start >= 0 && end > start);
		assert.match(compactWizard, /<div class="col-start-1 row-start-1 min-w-0" data-nav-content>/);
		assert.doesNotMatch(compactWizard, /in:fly|out:flyOutAbsolute/);
	});
});
