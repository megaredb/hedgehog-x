import { browser } from '$app/environment';
import { goto, invalidateAll } from '$app/navigation';
import { resolve } from '$app/paths';
import { tick } from 'svelte';
import { audioStore } from '$lib/features/audio-player';
import { strings } from '$lib/shared/constants';
import type { GuideSettings } from '$lib/shared/types';
import {
	GUIDE_SEARCH_QUERY,
	GUIDE_STEPS,
	buildGuideSteps,
	clampGuideStepIndex,
	pickGuideBookId,
	pickGuideVolumeId,
	type GuideStep
} from './guide-model';

export interface GuideState {
	open: boolean;
	index: number;
	steps: GuideStep[];
	busy: boolean;
	error: string | null;
	bookId: string | null;
	volumeId: string | null;
}

export const guideState = $state<GuideState>({
	open: false,
	index: 0,
	steps: [...GUIDE_STEPS],
	busy: false,
	error: null,
	bookId: null,
	volumeId: null
});

let navigationToken = 0;
let startedPlaybackForGuide = false;
let completionRequest: Promise<void> | null = null;

/** Applies the admin-configured guide order, enabled steps, texts and narration URLs. */
export function syncGuideSettings(settings: GuideSettings | null | undefined): void {
	const next = buildGuideSteps(settings);
	guideState.steps = [...next];
	if (guideState.steps.length === 0) {
		guideState.index = 0;
	} else if (guideState.index > guideState.steps.length - 1) {
		guideState.index = guideState.steps.length - 1;
	}
}

/** Reaching the last live step is completion, no matter what happens with the UI afterwards. */
export async function markGuideCompleted(): Promise<void> {
	if (!browser) return;
	if (completionRequest) {
		await completionRequest;
		return;
	}
	const request = (async () => {
		try {
			const response = await fetch('/api/guide/complete', {
				method: 'POST',
				headers: { accept: 'application/json' },
				keepalive: true
			});
			if (response.ok) await invalidateAll();
		} catch {
			// The next last-step visit or close retries the completion request.
		}
	})();
	completionRequest = request;
	try {
		await request;
	} finally {
		if (completionRequest === request) completionRequest = null;
	}
}

function currentDocumentHrefs(): string[] {
	if (!browser) return [];
	return Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href]')).map(
		(anchor) => anchor.getAttribute('href') ?? ''
	);
}

function queryVisible(selector: string): HTMLElement | null {
	if (!browser) return null;
	for (const element of document.querySelectorAll<HTMLElement>(selector)) {
		const rect = element.getBoundingClientRect();
		if (rect.width > 0 && rect.height > 0) return element;
	}
	return null;
}

function sleep(ms: number): Promise<void> {
	return new Promise((resolveSleep) => setTimeout(resolveSleep, ms));
}

async function waitForPicker<T>(picker: () => T | null, timeout = 3000): Promise<T | null> {
	const deadline = Date.now() + timeout;
	do {
		const value = picker();
		if (value) return value;
		await sleep(60);
	} while (Date.now() < deadline);
	return picker();
}

async function ensureBookId(): Promise<string | null> {
	if (guideState.bookId) return guideState.bookId;
	await goto(resolve('/books'));
	await tick();
	const bookId = await waitForPicker(() => pickGuideBookId(currentDocumentHrefs()));
	if (bookId) guideState.bookId = bookId;
	return bookId;
}

async function ensureVolumeId(): Promise<{ bookId: string; volumeId: string } | null> {
	const bookId = await ensureBookId();
	if (!bookId) return null;
	if (!guideState.volumeId) {
		await goto(resolve('/books/[bookId]', { bookId }));
		await tick();
		const volumeId = await waitForPicker(() => pickGuideVolumeId(currentDocumentHrefs(), bookId));
		if (!volumeId) return null;
		guideState.volumeId = volumeId;
	}
	return { bookId, volumeId: guideState.volumeId };
}

function dismissSearchDialog(): void {
	if (!browser || !document.querySelector('#global-search-input')) return;
	const overlay = document.querySelector<HTMLElement>('[data-slot="dialog-overlay"]');
	if (!overlay) return;
	overlay.dispatchEvent(
		new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'mouse' })
	);
	overlay.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
	overlay.click();
}

function dismissSupportSheet(): void {
	if (!browser) return;
	document.querySelector<HTMLElement>('[data-guide="support-sheet-close"]')?.click();
}

function supportSheetOpen(): boolean {
	return Boolean(document.querySelector('[data-guide="support-sheet-close"]'));
}

async function leaveGuideStep(step: GuideStep): Promise<void> {
	if (step.id === 'searchResults') {
		dismissSearchDialog();
		await waitForPicker(() => (document.querySelector('#global-search-input') ? null : true), 1500);
	}
	if (step.id === 'boosty' || step.id === 'telegramQr') {
		dismissSupportSheet();
		await waitForPicker(() => (supportSheetOpen() ? null : true), 1500);
	}
}

async function enterGuideStep(step: GuideStep): Promise<void> {
	await tick();
	if (step.id === 'searchResults') {
		if (!document.querySelector('#global-search-input')) {
			document.querySelector<HTMLElement>('[data-guide="global-search"]')?.click();
		}
		const input = await waitForPicker(
			() => document.querySelector<HTMLInputElement>('#global-search-input'),
			3000
		);
		if (!input) throw new Error('search-dialog-not-found');
		const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
		valueSetter?.call(input, GUIDE_SEARCH_QUERY);
		input.dispatchEvent(new Event('input', { bubbles: true }));
		await waitForPicker(() => document.querySelector('#global-search-results'), 3500);
		document.querySelector<HTMLElement>('[data-guide-panel]')?.focus({ preventScroll: true });
	}
	if (step.id === 'player' || step.id === 'preciseSeek') {
		if (!queryVisible('[data-slot="audio-player"]')) {
			const playButton = document.querySelector<HTMLButtonElement>(
				'[data-guide="volume-chapters"] button[aria-label^="Воспроизвести:"]'
			);
			if (playButton && !playButton.disabled) {
				startedPlaybackForGuide = true;
				playButton.click();
			}
		}
		await waitForPicker(() => queryVisible('[data-slot="audio-player"]'), 5000);
	}
	if (step.id === 'boosty' || step.id === 'telegramQr') {
		const targetSelector =
			step.id === 'boosty' ? '[data-guide="boosty-modal"]' : '[data-guide="support-card-qr"]';
		if (!queryVisible(targetSelector)) {
			const openerSelector =
				step.id === 'boosty'
					? '[data-guide="boosty-support-open"]'
					: '[data-guide="telegram-support-open"]';
			const opener = await waitForPicker(() => queryVisible(openerSelector), 3000);
			if (!opener) throw new Error('support-card-open-button-not-found');
			opener.click();
		}
		const supportModal = await waitForPicker(() => queryVisible(targetSelector), 3500);
		if (!supportModal) throw new Error('support-modal-not-found');
		document.querySelector<HTMLElement>('[data-guide-panel]')?.focus({ preventScroll: true });
	}
}

async function navigateForStep(step: GuideStep): Promise<void> {
	switch (step.route.kind) {
		case 'stay':
			return;
		case 'static':
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolve() builds the route; the query is appended here
			await goto(resolve(step.route.path) + (step.route.query ?? ''));
			return;
		case 'book': {
			const bookId = await ensureBookId();
			if (!bookId) throw new Error('book-not-found');
			await goto(resolve('/books/[bookId]', { bookId }));
			return;
		}
		case 'volume': {
			const context = await ensureVolumeId();
			if (!context) throw new Error('volume-not-found');
			const tab = step.route.tab ? '?tab=' + step.route.tab : '';
			/* eslint-disable svelte/no-navigation-without-resolve -- resolve() builds the route; the query is appended here */
			await goto(
				resolve('/books/[bookId]/[volumeId]', {
					bookId: context.bookId,
					volumeId: context.volumeId
				}) + tab
			);
			/* eslint-enable svelte/no-navigation-without-resolve */
			return;
		}
	}
}

function stopGuidePlayback(): void {
	if (!startedPlaybackForGuide) return;
	startedPlaybackForGuide = false;
	if (browser && audioStore.isPlaying) audioStore.pause();
}

export function startGuide(): void {
	if (guideState.steps.length === 0) return;
	navigationToken += 1;
	guideState.index = 0;
	guideState.busy = false;
	guideState.error = null;
	guideState.bookId = null;
	guideState.volumeId = null;
	guideState.open = true;
	if (guideState.steps.length === 1) void markGuideCompleted();
}

export function closeGuide(): void {
	if (guideState.open && guideState.index === guideState.steps.length - 1) {
		void markGuideCompleted();
	}
	navigationToken += 1;
	dismissSearchDialog();
	dismissSupportSheet();
	stopGuidePlayback();
	guideState.open = false;
	guideState.busy = false;
	guideState.error = null;
}

export function finishGuide(): void {
	closeGuide();
}

export async function goToGuideStep(index: number): Promise<void> {
	if (!browser || !guideState.open || guideState.busy) return;
	const total = guideState.steps.length;
	if (total <= 1) return;
	const nextIndex = clampGuideStepIndex(index, total);
	if (nextIndex === guideState.index) return;
	const current = guideState.steps[guideState.index];
	const next = guideState.steps[nextIndex];
	if (!current || !next) return;
	const token = ++navigationToken;
	guideState.busy = true;
	guideState.error = null;
	try {
		await leaveGuideStep(current);
		await navigateForStep(next);
		await enterGuideStep(next);
		if (token !== navigationToken) return;
		guideState.index = nextIndex;
		if (nextIndex === total - 1) void markGuideCompleted();
	} catch {
		if (token === navigationToken) guideState.error = strings.guide.loadError;
	} finally {
		if (token === navigationToken) guideState.busy = false;
	}
}

export async function nextGuideStep(): Promise<void> {
	if (guideState.index >= guideState.steps.length - 1) return;
	await goToGuideStep(guideState.index + 1);
}

export async function previousGuideStep(): Promise<void> {
	if (guideState.index <= 0) return;
	await goToGuideStep(guideState.index - 1);
}
