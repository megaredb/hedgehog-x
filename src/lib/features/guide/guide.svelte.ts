import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { tick } from 'svelte';
import { strings } from '$lib/shared/constants';
import {
	GUIDE_STEPS,
	clampGuideStepIndex,
	pickGuideBookId,
	pickGuideVolumeId,
	type GuideStep
} from './guide-model';

export interface GuideState {
	open: boolean;
	index: number;
	busy: boolean;
	error: string | null;
	bookId: string | null;
	volumeId: string | null;
}

export const guideState = $state<GuideState>({
	open: false,
	index: 0,
	busy: false,
	error: null,
	bookId: null,
	volumeId: null
});

let navigationToken = 0;

function currentDocumentHrefs(): string[] {
	if (!browser) return [];
	return Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href]')).map(
		(anchor) => anchor.getAttribute('href') ?? ''
	);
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

async function navigateForStep(step: GuideStep): Promise<void> {
	switch (step.route.kind) {
		case 'stay':
			return;
		case 'static':
			await goto(resolve(step.route.path));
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
			await goto(
				resolve('/books/[bookId]/[volumeId]', {
					bookId: context.bookId,
					volumeId: context.volumeId
				})
			);
			return;
		}
	}
}

export function startGuide(): void {
	navigationToken += 1;
	guideState.index = 0;
	guideState.busy = false;
	guideState.error = null;
	guideState.bookId = null;
	guideState.volumeId = null;
	guideState.open = true;
}

export function closeGuide(): void {
	navigationToken += 1;
	guideState.open = false;
	guideState.busy = false;
	guideState.error = null;
}

export function finishGuide(): void {
	closeGuide();
}

export async function goToGuideStep(index: number): Promise<void> {
	if (!browser || !guideState.open || guideState.busy) return;
	const nextIndex = clampGuideStepIndex(index);
	if (nextIndex === guideState.index) return;
	const token = ++navigationToken;
	guideState.busy = true;
	guideState.error = null;
	try {
		await navigateForStep(GUIDE_STEPS[nextIndex]);
		if (token !== navigationToken) return;
		guideState.index = nextIndex;
	} catch {
		if (token === navigationToken) guideState.error = strings.guide.loadError;
	} finally {
		if (token === navigationToken) guideState.busy = false;
	}
}

export async function nextGuideStep(): Promise<void> {
	if (guideState.index >= GUIDE_STEPS.length - 1) return;
	await goToGuideStep(guideState.index + 1);
}

export async function previousGuideStep(): Promise<void> {
	if (guideState.index <= 0) return;
	await goToGuideStep(guideState.index - 1);
}
