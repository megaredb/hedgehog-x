import { preloadData } from '$app/navigation';
import {
	cachePage,
	isAuthPage,
	isPageAppReady,
	isPageCached,
	markPageAppReady
} from '$lib/shared/lib/page-cache';
import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import { markImageReady } from '$lib/shared/lib/image-cache-state';
import { strings } from '$lib/shared/constants';
import { resolveMediaUrl } from '$lib/shared/lib/utils';

export type OfflinePagesStatus = 'idle' | 'preparing' | 'running' | 'paused' | 'done';

const PAUSE_KEY = 'hedgehog:offline-pages-paused';
const META_CACHE = 'offline-meta';
const AUDIO_CACHE = 'audio-cache';

const PAGE_LABELS: Record<string, string> = strings.helpers.offlinePageLabels;

export function offlinePageLabel(pathname: string | null): string {
	if (!pathname) return strings.helpers.offlinePreparing;
	if (pathname.startsWith('/books/')) return strings.helpers.offlineBookPage;
	return PAGE_LABELS[pathname] ?? pathname;
}

function loadPaused(): boolean {
	try {
		return localStorage.getItem(PAUSE_KEY) === '1';
	} catch {
		return false;
	}
}

function savePaused(value: boolean): void {
	try {
		if (value) localStorage.setItem(PAUSE_KEY, '1');
		else localStorage.removeItem(PAUSE_KEY);
	} catch {
		// Storage can be unavailable in private mode.
	}
}

type TaskKind = 'page' | 'image' | 'video' | 'audio' | 'meta';

interface Task {
	kind: TaskKind;
	url: string;
	label: string;
	bytes: number;
}

let paused = loadPaused();
let tasks: Task[] = [];
let contextKey = '';
let generation = 0;
let running = false;
let authenticated = false;
let startedAt = 0;

const state = $state({
	status: 'idle' as OfflinePagesStatus,
	completed: 0,
	total: 0,
	currentPath: null as string | null,
	currentLabel: null as string | null,
	paused,
	bytesDone: 0,
	bytesTotal: 0,
	etaSeconds: 0,
	failed: 0
});

function offlineFetchUrl(url: string): string {
	return resolveMediaUrl(url) || url;
}

/** Old and current cache keys (target and original manifest path). */
function offlineCacheTargets(url: string): string[] {
	return [...new Set([offlineFetchUrl(url), url])];
}

function offlineMediaFetchUrl(url: string): string {
	// Warm through the same-origin media proxy even when a direct CDN is enabled.
	// A cross-origin no-cors response is opaque: Chrome cannot read its
	// Content-Length and books roughly 7 MB against storage quota per response.
	// 482 images then show as ~2.8 MB in our progress (pages only) while taking
	// gigabytes on disk. The proxy returns a regular readable response instead;
	// cacheOfflineMedia stores it under the URL the renderer will request.
	try {
		const parsed = new URL(url, location.origin);
		if (parsed.pathname.startsWith('/api/media/')) {
			parsed.searchParams.set('proxy', '1');
			return parsed.pathname + parsed.search;
		}
	} catch {
		// Fall through to the normal resolved URL.
	}
	return offlineFetchUrl(url);
}

function offlineFetchMode(url: string): RequestMode {
	return url.startsWith('/') ? 'same-origin' : 'cors';
}

async function cachedMediaBytes(kind: TaskKind, url: string): Promise<number | null> {
	try {
		const cacheName =
			kind === 'video' ? 'video-cache-v2' : kind === 'audio' ? AUDIO_CACHE : 'image-cache';
		const cache = await caches.open(cacheName);
		for (const target of offlineCacheTargets(url)) {
			const response = await cache.match(target);
			if (!response) continue;
			// Legacy opaque responses cannot be measured and inflate quota; ignore them
			// so prepare re-fetches the file as a readable same-origin response.
			if (response.type === 'opaque') continue;
			return Number(response.headers.get('content-length') ?? 0) || 0;
		}
		return null;
	} catch {
		return null;
	}
}

async function purgeOpaqueMediaCache(): Promise<void> {
	for (const cacheName of ['image-cache', 'video-cache-v2', AUDIO_CACHE]) {
		try {
			const cache = await caches.open(cacheName);
			for (const request of await cache.keys()) {
				const response = await cache.match(request);
				if (response?.type === 'opaque') await cache.delete(request);
			}
		} catch {
			// Cleanup is best effort; the cache is checked again on the next prepare.
		}
	}
}

const SIZE_CACHE_KEY = 'hedgehog:offline-media-sizes';
const LAST_WARM_KEY = 'hedgehog:offline-last-warm';
const WARM_TTL_MS = 30 * 60 * 1000;
const sizeCache = new SvelteMap<string, number>();
let sizesLoaded = false;

function loadSizes(): void {
	if (sizesLoaded || typeof localStorage === 'undefined') return;
	sizesLoaded = true;
	try {
		const parsed = JSON.parse(localStorage.getItem(SIZE_CACHE_KEY) ?? '{}') as Record<
			string,
			unknown
		>;
		for (const [url, bytes] of Object.entries(parsed)) {
			if (typeof bytes === 'number' && bytes > 0) sizeCache.set(url, bytes);
		}
	} catch {
		// Ignore malformed cache.
	}
}

function flushSizes(): void {
	if (typeof localStorage === 'undefined') return;
	try {
		localStorage.setItem(SIZE_CACHE_KEY, JSON.stringify(Object.fromEntries(sizeCache)));
	} catch {
		// Storage can be unavailable.
	}
}

function recentlyWarmed(context: string): boolean {
	if (typeof localStorage === 'undefined') return false;
	try {
		const raw = JSON.parse(localStorage.getItem(LAST_WARM_KEY) ?? '{}') as Record<string, unknown>;
		const at = Number(raw[context]);
		return Number.isFinite(at) && Date.now() - at < WARM_TTL_MS;
	} catch {
		return false;
	}
}

function markWarmed(context: string): void {
	if (typeof localStorage === 'undefined') return;
	try {
		const raw = JSON.parse(localStorage.getItem(LAST_WARM_KEY) ?? '{}') as Record<string, unknown>;
		raw[context] = Date.now();
		localStorage.setItem(LAST_WARM_KEY, JSON.stringify(raw));
	} catch {
		// Storage can be unavailable.
	}
}

async function mapLimit<T>(
	items: T[],
	limit: number,
	fn: (item: T) => Promise<void>
): Promise<void> {
	let index = 0;
	const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
		while (index < items.length) {
			const current = items[index++];
			await fn(current);
		}
	});
	await Promise.all(workers);
}

async function probeBytes(url: string): Promise<number> {
	loadSizes();
	const known = sizeCache.get(url);
	if (known && known > 0) return known;
	try {
		const target = offlineMediaFetchUrl(url);
		const response = await fetch(target, {
			method: 'HEAD',
			mode: offlineFetchMode(target),
			cache: 'no-store',
			signal: AbortSignal.timeout(2500)
		});
		const bytes = Number(response.headers.get('content-length') ?? 0) || 0;
		if (bytes > 0) sizeCache.set(url, bytes);
		return bytes;
	} catch {
		return 0;
	}
}

async function cacheImage(url: string, isCurrent: () => boolean): Promise<number> {
	const bytes = await cacheOfflineMedia(url, 'image-cache', isCurrent);
	if (!isCurrent()) return 0;
	for (const target of offlineCacheTargets(url)) markImageReady(target);
	return bytes;
}

async function cacheOfflineMedia(
	url: string,
	cacheName: string,
	isCurrent: () => boolean
): Promise<number> {
	const cache = await caches.open(cacheName);
	const targets = offlineCacheTargets(url);
	let existing: Response | undefined;
	for (const target of targets) {
		if (!isCurrent()) return 0;
		existing = await cache.match(target);
		if (existing) break;
	}
	if (existing && existing.type !== 'opaque') {
		return Number(existing.headers.get('content-length') ?? 0) || 0;
	}
	if (existing) {
		if (!isCurrent()) return 0;
		for (const target of targets) await cache.delete(target);
	}
	const target = offlineMediaFetchUrl(url);
	const response = await fetch(target, { mode: offlineFetchMode(target) });
	if (!isCurrent()) return 0;
	if (!response.ok || response.type === 'opaque') return 0;
	const bytes = Number(response.headers.get('content-length') ?? 0) || 0;
	// Store only the resolved URL the renderer asks for; aliases would duplicate
	// the response body in Cache Storage and double the device usage again.
	await cache.put(offlineFetchUrl(url), response.clone());
	return bytes;
}

async function cacheVideo(url: string, isCurrent: () => boolean): Promise<number> {
	return cacheOfflineMedia(url, 'video-cache-v2', isCurrent);
}

async function cacheAudio(url: string, isCurrent: () => boolean): Promise<number> {
	return cacheOfflineMedia(url, AUDIO_CACHE, isCurrent);
}

async function execute(
	task: Task,
	isCurrent: () => boolean,
	authenticatedNow: boolean
): Promise<number> {
	if (!isCurrent()) return 0;
	switch (task.kind) {
		case 'page': {
			const stored = await cachePage(task.url, authenticatedNow, isCurrent);
			if (!isCurrent()) return 0;
			// HTML alone is not enough: SvelteKit lazy-loads the route's node chunks.
			// Preloading the data makes the browser fetch those chunks, and the
			// service worker caches them under /_app/immutable/ for offline use.
			if (stored && typeof navigator !== 'undefined' && navigator.onLine) {
				try {
					await preloadData(task.url);
					if (!isCurrent()) return 0;
					await markPageAppReady(new URL(task.url, location.origin).pathname);
				} catch {
					// A page can be unavailable for this user; other pages still warm.
				}
			}
			return task.bytes;
		}
		case 'image':
			return cacheImage(task.url, isCurrent);
		case 'video':
			return cacheVideo(task.url, isCurrent);
		case 'audio':
			return cacheAudio(task.url, isCurrent);
		case 'meta':
			return task.bytes;
	}
}

async function run(): Promise<void> {
	if (running || paused || tasks.length === 0) return;
	running = true;
	const token = generation;
	const authenticatedNow = authenticated;
	const isCurrent = () => token === generation;
	startedAt = Date.now();
	state.status = 'running';

	while (tasks.length > 0 && !paused && token === generation) {
		const task = tasks[0];
		state.currentPath = task.url;
		state.currentLabel = task.label;
		let succeeded = false;
		try {
			const bytes = await execute(task, isCurrent, authenticatedNow);
			succeeded = true;
			if (token === generation) {
				if (!task.bytes && bytes > 0) state.bytesTotal += bytes;
				state.bytesDone += task.bytes || bytes || 0;
			}
		} catch {
			// Retried on the next run; do not count a failed task as completed.
			if (token === generation) state.failed += 1;
		} finally {
			if (token === generation) {
				tasks.shift();
				if (succeeded) state.completed += 1;
				const elapsed = (Date.now() - startedAt) / 1000;
				const remaining = Math.max(0, state.bytesTotal - state.bytesDone);
				state.etaSeconds =
					state.bytesDone > 0 && elapsed > 0
						? Math.ceil((remaining / state.bytesDone) * elapsed)
						: 0;
			}
		}
	}

	if (token !== generation) return;
	running = false;
	if (tasks.length === 0) {
		state.status = 'done';
		state.currentPath = null;
		state.currentLabel = null;
		state.etaSeconds = 0;
	} else if (paused) {
		state.status = 'paused';
	}
}

async function prepare(
	authenticatedNow: boolean,
	isAdmin: boolean,
	token: number,
	initiallyPaused: boolean
): Promise<void> {
	state.status = 'preparing';
	try {
		await purgeOpaqueMediaCache();
		if (token !== generation) return;
		const response = await fetch('/api/offline/manifest', {
			cache: 'no-store',
			credentials: 'same-origin',
			signal: AbortSignal.timeout(6000)
		});
		if (token !== generation) return;
		if (!response.ok) throw new Error('manifest');
		const manifestResponse = response.clone();
		const manifest = (await response.json()) as {
			pages?: string[];
			images?: string[];
			videos?: string[];
			audio?: string[];
		};
		if (token !== generation) return;
		const metaCache = await caches.open(META_CACHE);
		if (token !== generation) return;
		await metaCache.put('/api/offline/manifest', manifestResponse);
		if (token !== generation) return;
		const pageList = [...new Set(['/settings', ...(manifest.pages ?? [])])];
		const pageTasks: Task[] = pageList.map((url) => ({
			kind: 'page',
			url,
			label: offlinePageLabel(url),
			bytes: 50_000
		}));
		const imageTasks: Task[] = [...new Set(manifest.images ?? [])].map((url) => ({
			kind: 'image',
			url,
			label: /preview|cover/i.test(url)
				? strings.helpers.offlineCover
				: strings.helpers.offlineIllustration,
			bytes: 0
		}));
		const videoTasks: Task[] = [...new Set(manifest.videos ?? [])].map((url) => ({
			kind: 'video',
			url,
			label: strings.helpers.offlineVideoBg,
			bytes: 0
		}));
		const audioTasks: Task[] = [...new Set(manifest.audio ?? [])].map((url) => ({
			kind: 'audio',
			url,
			label: strings.helpers.offlineCompletionAudio,
			bytes: 0
		}));
		const allTasks = [...pageTasks, ...imageTasks, ...videoTasks, ...audioTasks];
		// Settings must be available offline even if the user pauses everything else:
		// it is where the warm-up can be resumed. Preload its route chunks too.
		const storedSettings = await cachePage('/settings', true, () => token === generation);
		if (token !== generation) return;
		if (storedSettings) {
			try {
				await preloadData('/settings');
				if (token !== generation) return;
				await markPageAppReady('/settings');
			} catch {
				// Still offer the page; offline navigation will fall back if chunks are missing.
			}
		}
		const fresh = recentlyWarmed(contextKey);
		const pageCached = await Promise.all(
			pageTasks.map(async (task) => {
				const [cached, ready] = await Promise.all([
					isPageCached(task.url),
					isPageAppReady(task.url)
				]);
				return cached && ready && (!isAuthPage(task.url) || fresh) ? task : null;
			})
		);
		if (token !== generation) return;
		const cachedPages = new Set(pageCached.filter(Boolean).map((task) => task!.url));
		const pendingPages = pageTasks.filter((task) => !cachedPages.has(task.url));
		const mediaTasks = [...imageTasks, ...videoTasks, ...audioTasks];
		const cachedMedia = new SvelteSet<Task>();
		loadSizes();
		await mapLimit(mediaTasks, 4, async (task) => {
			if (token !== generation) return;
			const cachedBytes = await cachedMediaBytes(task.kind, task.url);
			if (token !== generation) return;
			if (cachedBytes !== null) {
				cachedMedia.add(task);
				task.bytes = cachedBytes || sizeCache.get(task.url) || 0;
				if (task.kind === 'image') {
					markImageReady(task.url);
					markImageReady(offlineFetchUrl(task.url));
				}
				return;
			}
			task.bytes = await probeBytes(task.url);
		});
		flushSizes();
		if (token !== generation) return;
		const pendingMedia = mediaTasks.filter((task) => !cachedMedia.has(task));
		tasks = [...pendingPages, ...pendingMedia];
		state.total = allTasks.length;
		state.completed = allTasks.length - tasks.length;
		state.bytesTotal = allTasks.reduce((sum, task) => sum + (task.bytes || 0), 0) + 1;
		state.bytesDone = allTasks
			.filter((task) => !tasks.includes(task))
			.reduce((sum, task) => sum + (task.bytes || 0), 0);
		markWarmed(contextKey);
		state.paused = initiallyPaused;
		if (initiallyPaused) {
			state.status = tasks.length ? 'paused' : 'done';
			return;
		}
		if (tasks.length === 0) {
			state.status = 'done';
			return;
		}
		state.status = 'running';
		void run();
	} catch {
		if (token !== generation) return;
		state.status = 'idle';
	}
}

function begin(authenticatedNow: boolean, isAdmin: boolean, userId: string | null): void {
	const nextKey = `${userId ?? 'guest'}:${authenticatedNow ? 'auth' : 'guest'}:${isAdmin ? 'admin' : 'user'}`;
	if (contextKey === nextKey) {
		if (state.status === 'idle') void prepare(authenticatedNow, isAdmin, generation, paused);
		else if (paused) state.status = tasks.length ? 'paused' : 'done';
		else if (tasks.length > 0 && !running) void run();
		return;
	}
	generation += 1;
	// A stale run() may still be unwinding its awaited task; it returns before
	// touching `running` once the token is obsolete, so the new generation owns
	// the flag and can start immediately.
	running = false;
	contextKey = nextKey;
	authenticated = authenticatedNow;
	paused = loadPaused();
	state.paused = paused;
	state.status = 'idle';
	state.completed = 0;
	state.total = 0;
	state.bytesDone = 0;
	state.bytesTotal = 0;
	state.etaSeconds = 0;
	state.failed = 0;
	tasks = [];
	void prepare(authenticatedNow, isAdmin, generation, paused);
}

function reset(): void {
	generation += 1;
	contextKey = '';
	running = false;
	paused = false;
	savePaused(false);
	tasks = [];
	state.status = 'idle';
	state.completed = 0;
	state.total = 0;
	state.currentPath = null;
	state.currentLabel = null;
	state.paused = false;
	state.bytesDone = 0;
	state.bytesTotal = 0;
	state.etaSeconds = 0;
	state.failed = 0;
	if (typeof localStorage !== 'undefined') {
		try {
			localStorage.removeItem(LAST_WARM_KEY);
		} catch {
			// Storage can be unavailable.
		}
	}
}

export const offlinePages = {
	get state() {
		return state;
	},
	get label() {
		return state.currentLabel ?? offlinePageLabel(state.currentPath);
	},
	start(authenticatedNow: boolean, isAdmin = false, userId: string | null = null): void {
		begin(authenticatedNow, isAdmin, userId);
	},
	forceStart(authenticatedNow = false, isAdmin = false, userId: string | null = null): void {
		reset();
		begin(authenticatedNow, isAdmin, userId);
	},
	reset(): void {
		reset();
	},
	pause(): void {
		paused = true;
		state.paused = true;
		state.status = tasks.length ? 'paused' : 'done';
		savePaused(true);
	},
	resume(): void {
		paused = false;
		state.paused = false;
		savePaused(false);
		if (tasks.length === 0) {
			state.status = 'done';
			return;
		}
		void run();
	}
};
