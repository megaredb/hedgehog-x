import { browser } from '$app/environment';
import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import { getMediaUrlCandidates } from '$lib/utils/mirror';

const probedSizes = new SvelteMap<string, number>();
const inFlight = new SvelteMap<string, Promise<number | null>>();
const failedUrls = new SvelteSet<string>();

function parseContentLength(header: string | null): number | null {
	if (!header) return null;
	const parsed = Number.parseInt(header, 10);
	return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function getProbedAudioSize(url: string | null | undefined): number {
	if (!url) return 0;
	return probedSizes.get(url) ?? 0;
}

export async function probeAudioSize(url: string | null | undefined): Promise<number | null> {
	if (!browser || !url) return null;
	const cached = probedSizes.get(url);
	if (cached) return cached;
	if (failedUrls.has(url)) return null;
	if (typeof navigator !== 'undefined' && !navigator.onLine) return null;

	const existing = inFlight.get(url);
	if (existing) return existing;

	const task = (async () => {
		const candidates = getMediaUrlCandidates(url);
		for (const candidate of candidates) {
			try {
				const res = await fetch(candidate, { method: 'HEAD' });
				if (!res.ok) continue;
				const len = parseContentLength(res.headers.get('content-length'));
				if (len && len > 0) {
					probedSizes.set(url, len);
					return len;
				}
			} catch {
				// Try next mirror candidate
			}
		}
		failedUrls.add(url);
		return null;
	})().finally(() => {
		inFlight.delete(url);
	});

	inFlight.set(url, task);
	return task;
}

export async function probeAudioSizesBatch(
	urls: Array<string | null | undefined>,
	concurrency = 4
): Promise<void> {
	if (!browser) return;
	const unique: string[] = [];
	for (const url of urls) {
		if (!url || probedSizes.has(url) || failedUrls.has(url) || unique.includes(url)) continue;
		unique.push(url);
	}
	if (unique.length === 0) return;

	let cursor = 0;
	const workers = Array.from({ length: Math.min(concurrency, unique.length) }, async () => {
		while (cursor < unique.length) {
			const nextUrl = unique[cursor++];
			if (nextUrl) await probeAudioSize(nextUrl);
		}
	});
	await Promise.all(workers);
}
