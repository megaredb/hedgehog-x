import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { GUIDE_SETTINGS_VERSION, GUIDE_STEP_IDS } from '$lib/shared/types';
import { createDefaultGuideSettings, normalizeGuideSettings } from './guide-settings';

describe('guide settings normalization', () => {
	it('fills all 48 steps with defaults and empty narration', () => {
		const settings = normalizeGuideSettings(undefined);
		assert.deepEqual(
			settings.steps.map((step) => step.id),
			[...GUIDE_STEP_IDS]
		);
		assert.equal(settings.steps.length, GUIDE_STEP_IDS.length);
		assert.equal(settings.version, GUIDE_SETTINGS_VERSION);
		assert.equal(
			settings.steps.every((step) => step.enabled && step.audioUrl === ''),
			true
		);
		assert.ok(settings.steps.every((step) => step.title && step.description));
	});

	it('keeps admin order, disabled flags, texts and safe audio URLs', () => {
		const base = createDefaultGuideSettings();
		const reordered = [
			base.steps[4],
			base.steps[0],
			...base.steps.slice(1, 4),
			...base.steps.slice(5)
		];
		const custom = reordered.map((step, index) => ({
			...step,
			enabled: step.id !== 'search',
			title: step.id === 'welcome' ? '  Мой гайд  ' : step.title,
			description: step.id === 'welcome' ? '  Своё описание  ' : step.description,
			audioUrl: index === 0 ? ' https://cdn.example.com/guide.mp3 ' : step.audioUrl
		}));
		const normalized = normalizeGuideSettings({
			version: GUIDE_SETTINGS_VERSION,
			steps: custom
		});
		assert.deepEqual(
			normalized.steps.map((step) => step.id),
			reordered.map((step) => step.id)
		);
		assert.equal(normalized.steps.find((step) => step.id === 'search')?.enabled, false);
		assert.equal(normalized.steps.find((step) => step.id === 'welcome')?.title, 'Мой гайд');
		assert.equal(
			normalized.steps.find((step) => step.id === 'welcome')?.description,
			'Своё описание'
		);
		assert.equal(
			normalized.steps.find((step) => step.id === reordered[0].id)?.audioUrl,
			'https://cdn.example.com/guide.mp3'
		);
	});

	it('drops unknown/duplicate ids, appends missing ids and rejects unsafe audio URLs', () => {
		const base = createDefaultGuideSettings();
		const normalized = normalizeGuideSettings({
			steps: [
				{ ...base.steps[0], audioUrl: 'javascript:alert(1)', title: ' ' },
				{ ...base.steps[0], enabled: false },
				{ id: 'unknown-step', enabled: true, title: 'x', description: 'y', audioUrl: '' },
				{ ...base.steps[1], audioUrl: '/api/media/guide/search.mp3' }
			]
		});
		assert.equal(normalized.steps.length, GUIDE_STEP_IDS.length);
		assert.equal(normalized.steps[0].id, 'welcome');
		assert.equal(normalized.steps[0].audioUrl, '');
		assert.equal(normalized.steps[1].id, 'search');
		assert.equal(normalized.steps[1].audioUrl, '/api/media/guide/search.mp3');
		assert.equal(normalized.steps.filter((step) => step.id === 'welcome').length, 1);
	});

	it('clamps oversized text and handles malformed input', () => {
		const normalized = normalizeGuideSettings({
			steps: [
				{
					id: 'welcome',
					title: 'x'.repeat(500),
					description: 'y'.repeat(3000),
					enabled: true,
					audioUrl: 'javascript:x'
				}
			]
		});
		assert.equal(normalized.steps[0].title.length, 200);
		assert.equal(normalized.steps[0].description.length, 2000);
		assert.equal(normalizeGuideSettings(null).steps.length, GUIDE_STEP_IDS.length);
		assert.equal(normalizeGuideSettings({ steps: 'nope' }).steps.length, GUIDE_STEP_IDS.length);
	});
	it('reorders legacy unversioned settings into the new menu-tour order once', () => {
		const base = createDefaultGuideSettings();
		const oldOrder = [...base.steps].reverse();
		const legacy = oldOrder.map((step) => ({
			...step,
			title: step.id === 'welcome' ? 'Свой заголовок' : step.title,
			audioUrl: step.id === 'welcome' ? '/api/media/guide/welcome.mp3' : ''
		}));
		const normalized = normalizeGuideSettings({ steps: legacy });
		assert.equal(normalized.version, GUIDE_SETTINGS_VERSION);
		assert.deepEqual(
			normalized.steps.map((step) => step.id),
			[...GUIDE_STEP_IDS]
		);
		assert.equal(normalized.steps.find((step) => step.id === 'welcome')?.title, 'Свой заголовок');
		assert.equal(
			normalized.steps.find((step) => step.id === 'welcome')?.audioUrl,
			'/api/media/guide/welcome.mp3'
		);
	});
});
