import { cachePage, isPageCached, offlinePagePaths } from './page-cache';

export type OfflinePagesStatus = 'idle' | 'running' | 'paused' | 'done';

const PAUSE_KEY = 'hedgehog:offline-pages-paused';

const PAGE_LABELS: Record<string, string> = {
	'/': 'Главная',
	'/books': 'Каталог',
	'/broadcasts': 'Трансляции',
	'/bookmarks': 'Закладки',
	'/history': 'История',
	'/downloads': 'Загрузки',
	'/community': 'Сообщество',
	'/support': 'Поддержать',
	'/about': 'О сайте',
	'/profile': 'Профиль',
	'/settings': 'Настройки',
	'/subscription': 'Premium',
	'/donors': 'Топ донатеров',
	'/admin': 'Админка'
};

export function offlinePageLabel(pathname: string | null): string {
	if (!pathname) return 'Подготовка...';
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

let paused = loadPaused();
let queue: string[] = [];
let contextKey = '';
let generation = 0;
let running = false;
let authenticated = false;

const state = $state({
	status: 'idle' as OfflinePagesStatus,
	completed: 0,
	total: 0,
	currentPath: null as string | null,
	currentLabel: null as string | null,
	paused
});

async function run(): Promise<void> {
	if (running || paused || queue.length === 0) return;
	running = true;
	const token = generation;
	state.status = 'running';

	while (queue.length > 0 && !paused && token === generation) {
		const pathname = queue[0];
		state.currentPath = pathname;
		state.currentLabel = offlinePageLabel(pathname);
		try {
			if (!(await isPageCached(pathname))) {
				await cachePage(pathname, authenticated);
			}
		} catch {
			// Keep the remaining queue moving.
		} finally {
			if (token === generation) {
				queue.shift();
				state.completed += 1;
			}
		}
	}

	running = false;
	if (token !== generation) return;
	if (queue.length === 0) {
		state.status = 'done';
		state.currentPath = null;
		state.currentLabel = null;
	} else if (paused) {
		state.status = 'paused';
	}
}

async function prepare(paths: string[], token: number, initiallyPaused: boolean): Promise<void> {
	const cached: string[] = [];
	const pending: string[] = [];
	for (const pathname of paths) {
		if (token !== generation) return;
		if (await isPageCached(pathname)) cached.push(pathname);
		else pending.push(pathname);
	}

	if (token !== generation) return;
	queue = pending;
	state.total = paths.length;
	state.completed = cached.length;
	state.currentPath = null;
	state.currentLabel = null;
	state.paused = initiallyPaused;

	if (initiallyPaused) {
		state.status = queue.length > 0 ? 'paused' : 'done';
		return;
	}
	if (queue.length === 0) {
		state.status = 'done';
		return;
	}
	state.status = 'running';
	void run();
}

function begin(authenticatedNow: boolean, isAdmin: boolean, userId: string | null): void {
	const nextKey = `${userId ?? 'guest'}:${authenticatedNow ? 'auth' : 'guest'}:${isAdmin ? 'admin' : 'user'}`;
	if (contextKey === nextKey) {
		if (paused) state.status = state.completed < state.total ? 'paused' : 'done';
		else if (queue.length > 0 && !running) void run();
		return;
	}

	generation += 1;
	contextKey = nextKey;
	authenticated = authenticatedNow;
	paused = loadPaused();
	state.paused = paused;
	state.status = 'idle';
	state.completed = 0;
	state.currentPath = null;
	state.currentLabel = null;
	const paths = offlinePagePaths(authenticatedNow, isAdmin);
	state.total = paths.length;
	void prepare(paths, generation, paused);
}

export const offlinePages = {
	get state() {
		return state;
	},
	get label() {
		return offlinePageLabel(state.currentPath);
	},
	start(authenticatedNow: boolean, isAdmin = false, userId: string | null = null): void {
		begin(authenticatedNow, isAdmin, userId);
	},
	pause(): void {
		paused = true;
		state.paused = true;
		state.status = 'paused';
		savePaused(true);
	},
	resume(): void {
		paused = false;
		state.paused = false;
		savePaused(false);
		if (queue.length === 0) {
			state.status = 'done';
			return;
		}
		void run();
	}
};
