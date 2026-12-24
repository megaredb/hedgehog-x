import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	SETTINGS_SECTIONS,
	getSettingsSectionMeta,
	isSettingsSection,
	resolveSettingsSection,
	rovingRadioIndex,
	settingsSectionQuery
} from './settingsSections';

describe('settingsSections', () => {
	it('resolves a known query section and ignores unknown ones', () => {
		assert.equal(
			resolveSettingsSection(new URL('https://example.test/settings?section=network')),
			'network'
		);
		assert.equal(
			resolveSettingsSection(new URL('https://example.test/settings?section=missing#storage')),
			'storage'
		);
	});

	it('resolves a hash section and defaults to audio', () => {
		assert.equal(resolveSettingsSection(new URL('https://example.test/settings#sync')), 'sync');
		assert.equal(resolveSettingsSection(new URL('https://example.test/settings')), 'audio');
		assert.equal(resolveSettingsSection(new URL('https://example.test/settings#unknown')), 'audio');
		assert.equal(
			resolveSettingsSection(new URL('https://example.test/settings?section=bogus')),
			'audio'
		);
	});

	it('builds the same section URLs as the settings navigation', () => {
		assert.equal(settingsSectionQuery('audio'), '');
		assert.equal(settingsSectionQuery('notifications'), '?section=notifications');
		assert.equal(settingsSectionQuery('storage'), '?section=storage');
	});

	it('validates and describes every known section', () => {
		for (const section of SETTINGS_SECTIONS) {
			assert.equal(isSettingsSection(section.id), true);
			assert.equal(getSettingsSectionMeta(section.id).label, section.label);
		}
		assert.equal(isSettingsSection(null), false);
		assert.equal(isSettingsSection(''), false);
		assert.equal(isSettingsSection('unknown'), false);
		assert.equal(getSettingsSectionMeta('audio').id, 'audio');
	});

	it('handles roving radio arrows with wrap, Home and End', () => {
		assert.equal(rovingRadioIndex('ArrowRight', 0, 3), 1);
		assert.equal(rovingRadioIndex('ArrowDown', 2, 3), 0);
		assert.equal(rovingRadioIndex('ArrowLeft', 0, 3), 2);
		assert.equal(rovingRadioIndex('ArrowUp', 1, 3), 0);
		assert.equal(rovingRadioIndex('Home', 2, 3), 0);
		assert.equal(rovingRadioIndex('End', 0, 3), 2);
	});

	it('ignores non-navigation keys and empty groups', () => {
		assert.equal(rovingRadioIndex('Enter', 0, 3), null);
		assert.equal(rovingRadioIndex('Tab', 0, 3), null);
		assert.equal(rovingRadioIndex('ArrowRight', 0, 0), null);
		assert.equal(rovingRadioIndex('ArrowRight', -1, 3), null);
	});
});
