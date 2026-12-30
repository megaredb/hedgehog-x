import { strings } from '$lib/shared/constants';
import {
	GUIDE_SETTINGS_VERSION,
	GUIDE_STEP_IDS,
	type GuideSettings,
	type GuideStepSettings,
	type GuideStepId
} from '$lib/shared/types';
import { createSettingsCache } from './settings-cache';

export const GUIDE_TITLE_MAX = 200;
export const GUIDE_DESCRIPTION_MAX = 2000;
export const GUIDE_AUDIO_URL_MAX = 1024;

function defaultGuideStep(id: GuideStepId): GuideStepSettings {
	return {
		id,
		enabled: true,
		title: strings.guide.steps[id].title,
		description: strings.guide.steps[id].description,
		audioUrl: ''
	};
}

export function createDefaultGuideSettings(): GuideSettings {
	return { version: GUIDE_SETTINGS_VERSION, steps: GUIDE_STEP_IDS.map(defaultGuideStep) };
}

function cleanAudioUrl(value: unknown): string {
	if (typeof value !== 'string') return '';
	const url = value.trim();
	if (!url) return '';
	if (url.startsWith('/api/media/')) return url.slice(0, GUIDE_AUDIO_URL_MAX);
	try {
		const parsed = new URL(url);
		if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
		return parsed.toString().slice(0, GUIDE_AUDIO_URL_MAX);
	} catch {
		return '';
	}
}

function clampText(value: unknown, fallback: string, max: number): string {
	if (typeof value !== 'string') return fallback;
	const clean = value.trim();
	return clean ? clean.slice(0, max) : fallback;
}

export function normalizeGuideSettings(value: unknown): GuideSettings {
	const row = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
	const rawSteps = Array.isArray(row.steps) ? row.steps : [];
	const seen = new Set<GuideStepId>();
	const steps: GuideStepSettings[] = [];
	for (const raw of rawSteps) {
		if (!raw || typeof raw !== 'object') continue;
		const item = raw as Record<string, unknown>;
		const id = item.id as GuideStepId;
		if (!GUIDE_STEP_IDS.includes(id) || seen.has(id)) continue;
		seen.add(id);
		const fallback = defaultGuideStep(id);
		steps.push({
			id,
			enabled: item.enabled !== false,
			title: clampText(item.title, fallback.title, GUIDE_TITLE_MAX),
			description: clampText(item.description, fallback.description, GUIDE_DESCRIPTION_MAX),
			audioUrl: cleanAudioUrl(item.audioUrl)
		});
	}
	for (const id of GUIDE_STEP_IDS) {
		if (!seen.has(id)) steps.push(defaultGuideStep(id));
	}
	const version = Number(row.version);
	if (version !== GUIDE_SETTINGS_VERSION) {
		// The guide became a menu tour: reorder legacy saved steps once while keeping
		// every admin-provided title, description, audio URL and enabled flag.
		const order = new Map(GUIDE_STEP_IDS.map((id, index) => [id, index]));
		steps.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
	}
	return { version: GUIDE_SETTINGS_VERSION, steps };
}

function cloneGuideSettings(value: GuideSettings): GuideSettings {
	return { version: value.version, steps: value.steps.map((step) => ({ ...step })) };
}

const guideSettingsCache = createSettingsCache<GuideSettings>({
	key: 'guide',
	normalize: normalizeGuideSettings,
	fallback: createDefaultGuideSettings,
	clone: cloneGuideSettings
});

export function loadGuideSettings(force = false): Promise<GuideSettings> {
	return guideSettingsCache.load(force);
}

export function saveGuideSettings(input: unknown): Promise<GuideSettings> {
	return guideSettingsCache.save(input);
}

export function invalidateGuideSettingsCache(): void {
	guideSettingsCache.invalidate();
}
