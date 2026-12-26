import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';

const read = (path: URL) => fs.readFileSync(path, 'utf8');
const scheduleSource = read(
	new URL('../../features/broadcasts/ui/BroadcastScheduleLevel.svelte', import.meta.url)
);
const navigatorSource = read(new URL('./AdaptiveNavigator.svelte', import.meta.url));
const stackSource = read(
	new URL('../../shared/ui/drawer/adaptive-drawer-stack.svelte', import.meta.url)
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
			new URL('../../features/broadcasts/ui/BroadcastCreateFlow.svelte', import.meta.url)
		);
		assert.match(
			flow,
			/id: 'details'[\s\S]*?mobile: \{ presentation: 'replace' \}[\s\S]*?desktop: \{ presentation: 'tab' \}/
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
});
