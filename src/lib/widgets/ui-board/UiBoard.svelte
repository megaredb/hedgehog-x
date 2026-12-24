<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import {
		Layers,
		Moon,
		Network,
		PanelLeft,
		RotateCcw,
		ScanLine,
		Search,
		SearchX,
		SquareDashed,
		Sun,
		ZoomIn,
		ZoomOut
	} from '@lucide/svelte';
	import { Switch } from '$lib/shared/ui/switch';
	import { setTheme } from '$lib/features/theme';
	import Foundations from './sections/Foundations.svelte';
	import RefactorStatus from './sections/RefactorStatus.svelte';
	import LazyBoardSection from './parts/LazyBoardSection.svelte';
	import BoardPanel from './parts/BoardPanel.svelte';
	import BoardLinks from './parts/BoardLinks.svelte';
	import SeedScene from './seed/SeedScene.svelte';
	import SeedPanel from './seed/SeedPanel.svelte';
	import {
		SEED_LAST_STEP,
		seedCameraGroups,
		seedNodesAt,
		type SeedCameraGroup
	} from './seed/seed-model';
	import { deferredSections } from './parts/deferred-sections';
	import { boardVisibility, boardRegistry } from './parts/board-visibility.svelte';
	import { boardCameraGroups, type BoardCameraGroup } from './parts/board-layers';
	import { boardFileSearchQuery } from './parts/board-file-tree';
	import {
		activateAllBoardSections,
		activateBoardSection,
		boardSectionState
	} from './parts/board-lazy-state.svelte';
	import './ui-board.css';

	const levelLinks = [
		{ id: 'level-refactor', label: 'refactor' },
		{ id: 'level-tokens', label: 'tokens' },
		{ id: 'level-shared-ui', label: 'shared/ui' },
		{ id: 'level-entities', label: 'entities' },
		{ id: 'level-features', label: 'features' },
		{ id: 'level-feature-compositions', label: 'feature compositions' },
		{ id: 'level-chrome', label: 'chrome' },
		{ id: 'level-modals', label: 'modals' },
		{ id: 'level-inventory', label: 'inventory' },
		{ id: 'level-pages', label: 'pages' },
		{ id: 'level-mobile', label: 'mobile' },
		{ id: 'level-broadcast', label: 'broadcast' },
		{ id: 'level-broadcast-chat', label: 'chat' },
		{ id: 'level-player-parts', label: 'player' },
		{ id: 'level-dnd', label: 'dnd' },
		{ id: 'level-icons', label: 'icons' },
		{ id: 'level-breakpoints', label: 'breakpoints' }
	] as const;

	const SCALE_MIN = 0.2;
	const SCALE_MAX = 1.8;
	const PANEL_GAP = 24;
	const deferredIds = new Set(deferredSections.map((section) => section.id));

	interface WorldRect {
		left: number;
		top: number;
		right: number;
		bottom: number;
	}

	let viewport = $state<HTMLDivElement | null>(null);
	let plane = $state<HTMLDivElement | null>(null);
	let toolbarEl = $state<HTMLDivElement | null>(null);
	let searchInputEl = $state<HTMLInputElement | null>(null);
	let panX = $state(0);
	let panY = $state(0);
	let zoom = $state(1);
	let panning = $state(false);
	let spaceHeld = $state(false);
	let smooth = $state(false);
	let debugOutlines = $state(false);
	let showDots = $state(true);
	let showLinks = $state(false);
	let fsdBounds = $state(false);
	let searchInput = $state('');
	let searchTerm = $state('');
	let searchMatches = $state(0);
	let searchState = $state<'idle' | 'searching' | 'done'>('idle');
	let searchEpoch = $state(0);
	let filterVersion = $state(0);
	let isDark = $state(true);
	let panelOpen = $state(true);
	let panelWidth = $state(300);
	let panelTab = $state<'files' | 'visibility'>('files');
	let toolbarHeight = $state(118);
	let activePreset = $state<string | null>(null);
	let presetBusy = $state<string | null>(null);
	let seedMode = $state(false);
	let seedStep = $state(SEED_LAST_STEP);
	let notice = $state('');
	let noticeTimer: ReturnType<typeof setTimeout> | undefined;
	let suppressClick = false;
	let lastFitKey = '';
	const drag = { pointerId: -1, startX: 0, startY: 0, originX: 0, originY: 0, moved: false };

	// Camera writes are rAF-throttled: pointer/wheel bursts update `pending` and
	// only the last value of a frame is committed to the DOM. Buttons/presets
	// commit synchronously.
	const pending = { x: 0, y: 0, z: 1 };
	let cameraFrame = 0;

	function commitCamera(x: number, y: number, z: number) {
		if (cameraFrame) {
			cancelAnimationFrame(cameraFrame);
			cameraFrame = 0;
		}
		pending.x = x;
		pending.y = y;
		pending.z = z;
		panX = x;
		panY = y;
		zoom = z;
	}

	function scheduleCamera() {
		if (cameraFrame) return;
		cameraFrame = requestAnimationFrame(() => {
			cameraFrame = 0;
			panX = pending.x;
			panY = pending.y;
			zoom = pending.z;
		});
	}

	function flushPendingCamera() {
		if (!cameraFrame) return;
		cancelAnimationFrame(cameraFrame);
		cameraFrame = 0;
		panX = pending.x;
		panY = pending.y;
		zoom = pending.z;
	}

	const normalizedInput = $derived(normalizeSearch(searchInput));
	const searchBusy = $derived(
		normalizedInput.length > 0 && (searchState === 'searching' || normalizedInput !== searchTerm)
	);
	const showEmpty = $derived(
		normalizedInput.length > 0 && !searchBusy && searchState === 'done' && searchMatches === 0
	);
	const panelOffset = $derived(panelOpen ? panelWidth + PANEL_GAP : 0);

	function applyTheme(next: 'light' | 'dark') {
		isDark = next === 'dark';
		setTheme(next, { sync: false });
	}

	function clamp(value: number, min: number, max: number): number {
		return Math.min(max, Math.max(min, value));
	}

	function isEditableTarget(target: EventTarget | null): boolean {
		return (
			target instanceof Element &&
			Boolean(target.closest('input, textarea, select, [contenteditable="true"]'))
		);
	}

	function isInteractiveTarget(target: EventTarget | null): boolean {
		if (!(target instanceof Element)) return false;
		return Boolean(
			target.closest(
				'button, a, input, textarea, select, summary, label, [role="button"], [role="radio"], [role="tab"], [role="switch"], [data-ub-no-pan], .ub-inline-modal'
			)
		);
	}

	function zoomAt(factor: number, clientX: number, clientY: number) {
		if (!viewport) return;
		const rect = viewport.getBoundingClientRect();
		const px = clientX - rect.left;
		const py = clientY - rect.top;
		const current = pending.z;
		const next = clamp(current * factor, SCALE_MIN, SCALE_MAX);
		if (next === current) return;
		pending.x = px - ((px - pending.x) * next) / current;
		pending.y = py - ((py - pending.y) * next) / current;
		pending.z = next;
		scheduleCamera();
	}

	function zoomBy(factor: number) {
		if (!viewport) return;
		const rect = viewport.getBoundingClientRect();
		smooth = false;
		activePreset = null;
		zoomAt(factor, rect.left + rect.width / 2, rect.top + rect.height / 2);
	}

	function normalizeSearch(value: string): string {
		return value
			.toLowerCase()
			.replace(/[^\p{L}\p{N}]+/gu, ' ')
			.trim();
	}

	function resetView() {
		smooth = false;
		activePreset = null;
		commitCamera(0, 0, 1);
	}

	function showNotice(text: string) {
		notice = text;
		if (noticeTimer) clearTimeout(noticeTimer);
		noticeTimer = setTimeout(() => {
			notice = '';
			noticeTimer = undefined;
		}, 3600);
	}

	function clearSearchMarks(root: ParentNode) {
		for (const el of root.querySelectorAll<HTMLElement>('.ub-search-off')) {
			el.classList.remove('ub-search-off');
		}
		for (const el of root.querySelectorAll<HTMLElement>('.ub-search-match')) {
			el.classList.remove('ub-search-match');
		}
	}

	function clearSearch() {
		searchInput = '';
		searchTerm = '';
		searchMatches = 0;
		searchState = 'idle';
		lastFitKey = '';
		activePreset = activePreset === 'search' ? null : activePreset;
		boardSectionState.searching = false;
		if (plane) clearSearchMarks(plane);
	}

	function pickFile(path: string) {
		const query = boardFileSearchQuery(path);
		searchInput = query;
		searchTerm = normalizeSearch(query);
		searchMatches = -1;
		searchState = 'searching';
		searchEpoch += 1;
		lastFitKey = '';
		activePreset = 'search';
		searchInputEl?.blur();
		notice = '';
	}

	function unionRects(rects: WorldRect[]): WorldRect | null {
		if (rects.length === 0) return null;
		let left = Infinity;
		let top = Infinity;
		let right = -Infinity;
		let bottom = -Infinity;
		for (const rect of rects) {
			left = Math.min(left, rect.left);
			top = Math.min(top, rect.top);
			right = Math.max(right, rect.right);
			bottom = Math.max(bottom, rect.bottom);
		}
		return { left, top, right, bottom };
	}

	/** World-space rect (plane origin, pad x/y) independent of the current camera. */
	function worldRectOf(element: Element): WorldRect | null {
		const root = plane;
		if (!root) return null;
		const planeRect = root.getBoundingClientRect();
		if (root.offsetWidth === 0 || planeRect.width === 0) return null;
		const scale = planeRect.width / root.offsetWidth;
		const rect = element.getBoundingClientRect();
		return {
			left: (rect.left - planeRect.left) / scale,
			top: (rect.top - planeRect.top) / scale,
			right: (rect.right - planeRect.left) / scale,
			bottom: (rect.bottom - planeRect.top) / scale
		};
	}

	function usableArea(): { left: number; top: number; width: number; height: number } {
		const rect = viewport?.getBoundingClientRect() ?? {
			left: 0,
			top: 0,
			width: window.innerWidth,
			height: window.innerHeight
		};
		const left = 12 + (panelOpen ? panelWidth + PANEL_GAP : 0);
		const top = toolbarHeight + 22;
		return {
			left,
			top,
			width: Math.max(240, rect.width - left - 12),
			height: Math.max(160, rect.height - top - 46)
		};
	}

	function fitWorldRect(
		bounds: WorldRect,
		options: { maxZoom?: number; padding?: number; minZoom?: number } = {}
	) {
		if (!viewport) return;
		const area = usableArea();
		const padding = options.padding ?? 36;
		const width = Math.max(1, bounds.right - bounds.left);
		const height = Math.max(1, bounds.bottom - bounds.top);
		const raw = Math.min((area.width - padding * 2) / width, (area.height - padding * 2) / height);
		if (!Number.isFinite(raw)) return;
		const nextZoom = clamp(raw, options.minZoom ?? SCALE_MIN, options.maxZoom ?? 1);
		const centerX = (bounds.left + bounds.right) / 2;
		const centerY = (bounds.top + bounds.bottom) / 2;
		smooth = false;
		commitCamera(
			area.left + area.width / 2 - centerX * nextZoom,
			area.top + area.height / 2 - centerY * nextZoom,
			nextZoom
		);
	}

	function fitToSections(ids: string[], options: { maxZoom?: number; padding?: number } = {}) {
		const rects: WorldRect[] = [];
		for (const id of ids) {
			const element = document.getElementById(id);
			if (!element) continue;
			const rect = worldRectOf(element);
			if (rect) rects.push(rect);
		}
		const union = unionRects(rects);
		if (!union) return false;
		fitWorldRect(union, options);
		return true;
	}

	function fitSearchResults(): boolean {
		const root = plane;
		if (!root) return false;
		const elements = Array.from(root.querySelectorAll<HTMLElement>('.ub-search-match')).filter(
			(element) => !element.closest('.ub-node-off, .ub-vis-off, .ub-search-off')
		);
		// The inventory specimen lists every source path, so it matches almost any
		// file query. Prefer real specimens for the camera; fall back to inventory
		// only when it is the sole result (leaf click for a file without a specimen).
		const preferred = elements.filter((element) => !element.closest('#level-inventory'));
		const chosen = preferred.length > 0 ? preferred : elements;
		const rects: WorldRect[] = [];
		for (const element of chosen) {
			const rect = worldRectOf(element);
			if (rect) rects.push(rect);
		}
		const union = unionRects(rects);
		if (!union) return false;
		smooth = false;
		activePreset = 'search';
		if (rects.length === 1) {
			// A single result is centered and zoomed in even when the specimen is
			// taller than the viewport.
			fitWorldRect(union, { maxZoom: 1.15, minZoom: 0.65, padding: 48 });
		} else {
			fitWorldRect(union, { maxZoom: 0.95, padding: 48 });
		}
		return true;
	}

	function nextFrame(): Promise<void> {
		return new Promise((resolve) => requestAnimationFrame(() => resolve()));
	}

	async function waitForSections(ids: string[]) {
		const target = ids.filter((id) => deferredIds.has(id));
		for (const id of target) activateBoardSection(id);
		if (target.length > 0) {
			const deadline = performance.now() + 3500;
			while (performance.now() < deadline) {
				if (target.every((id) => boardSectionState.loaded[id])) break;
				await new Promise((resolve) => setTimeout(resolve, 40));
			}
		}
		await tick();
		await nextFrame();
	}

	async function applyPreset(group: BoardCameraGroup) {
		if (presetBusy) return;
		presetBusy = group.id;
		activePreset = group.id;
		try {
			if (group.enableLinks) showLinks = true;
			if (group.sectionIds === 'all') {
				if (plane) {
					fitWorldRect(
						{ left: 0, top: 0, right: plane.offsetWidth, bottom: plane.offsetHeight },
						{ padding: 10, maxZoom: 0.9 }
					);
				}
				return;
			}
			const ids = group.sectionIds.filter((id) => document.getElementById(id));
			await waitForSections(ids);
			fitToSections(ids, { padding: 36, maxZoom: 0.9 });
		} finally {
			presetBusy = null;
		}
	}

	function seedNodeElements(ids?: string[] | 'all'): HTMLElement[] {
		if (!plane) return [];
		const all = Array.from(plane.querySelectorAll<HTMLElement>('.ub-seed-node'));
		if (!ids || ids === 'all') return all;
		const wanted = new Set(ids);
		return all.filter((element) => wanted.has(element.dataset.seedNode ?? ''));
	}

	function fitSeedNodes(
		ids?: string[] | 'all',
		options: { maxZoom?: number; padding?: number } = {}
	) {
		const rects: WorldRect[] = [];
		for (const element of seedNodeElements(ids)) {
			const rect = worldRectOf(element);
			if (rect) rects.push(rect);
		}
		const union = unionRects(rects);
		if (!union) return false;
		fitWorldRect(union, { padding: options.padding ?? 40, maxZoom: options.maxZoom ?? 0.9 });
		return true;
	}

	async function settleSeedScene() {
		await tick();
		await nextFrame();
	}

	async function setSeedStep(next: number) {
		const clamped = clamp(Math.round(next), 0, SEED_LAST_STEP);
		seedStep = clamped;
		showLinks = clamped >= SEED_LAST_STEP;
		activePreset = null;
		smooth = false;
		await settleSeedScene();
		if (clamped === 0) {
			resetView();
			showNotice('Шаг 0 — пустой каркас: world пуст, связи выключены.');
		} else {
			fitSeedNodes('all');
			showNotice(
				`Шаг ${clamped} из ${SEED_LAST_STEP}: ${seedNodesAt(clamped).length} узлов на сцене.`
			);
		}
	}

	async function toggleSeedMode() {
		seedMode = !seedMode;
		activePreset = null;
		smooth = false;
		if (seedMode) {
			clearSearch();
			panelOpen = true;
			seedStep = SEED_LAST_STEP;
			showLinks = true;
			await settleSeedScene();
			if (!fitSeedNodes('all')) resetView();
			showNotice('Режим «Наполнение»: шаг 8 из 8 — вся seed-сцена.');
		} else {
			showLinks = false;
			clearSearch();
			await settleSeedScene();
			showNotice('Обычная доска: 17 разделов и 196 образцов.');
		}
	}

	async function applySeedPreset(group: SeedCameraGroup) {
		if (presetBusy) return;
		presetBusy = group.id;
		activePreset = group.id;
		try {
			if (group.enableLinks) showLinks = true;
			await settleSeedScene();
			if (!fitSeedNodes(group.nodeIds === 'all' ? 'all' : group.nodeIds)) {
				if (group.nodeIds === 'all') resetView();
				else showNotice('В этом пресете пока нет узлов — добавьте их шагами слева.');
			}
		} finally {
			presetBusy = null;
		}
	}

	function applySearchPreset() {
		if (!normalizedInput) {
			searchInputEl?.focus();
			showNotice('Введите запрос в поиске — пресет покажет найденные образцы.');
			return;
		}
		if (searchBusy) {
			showNotice('Поиск ещё идёт — дождитесь результата.');
			return;
		}
		if (!fitSearchResults()) showNotice('По запросу ничего не найдено.');
	}

	// Debounce the typed query; node visibility toggles re-run the filter without
	// resetting the camera.
	$effect(() => {
		const normalized = normalizedInput;
		if (!normalized) {
			searchTerm = '';
			return;
		}
		if (normalized === searchTerm) return;
		const timer = setTimeout(() => {
			searchTerm = normalized;
		}, 160);
		return () => clearTimeout(timer);
	});

	// Search is intentionally DOM-based: every section (including new ones) stays
	// searchable without a manual specimen registry. Filtering only toggles a
	// visibility/opacity/pointer-events class — nodes stay mounted and the layout
	// keeps its geometry.
	$effect(() => {
		const query = searchTerm;
		const epoch = searchEpoch;
		void boardVisibility.real;
		void boardVisibility.forced;
		void boardVisibility.mock;
		void boardRegistry.version;
		void boardSectionState.version;
		void boardSectionState.loadedVersion;
		const root = plane;
		if (!root) return;
		clearSearchMarks(root);
		if (!query) {
			boardSectionState.searching = false;
			searchState = 'idle';
			searchMatches = 0;
			lastFitKey = '';
			filterVersion = untrack(() => filterVersion) + 1;
			return;
		}
		boardSectionState.searching = true;
		const searchIncomplete = deferredSections.some(
			(section) => !boardSectionState.loaded[section.id] || !boardSectionState.active[section.id]
		);
		if (searchIncomplete) {
			searchState = 'searching';
			searchMatches = -1;
			activateAllBoardSections();
			filterVersion = untrack(() => filterVersion) + 1;
			// Lazy section loads can finish outside this effect's dependency flush
			// (notably when a cold chunk resolves after dozens of siblings). Poll
			// loaded flags and force one explicit re-run instead of leaving the
			// field stuck on «…» until the user edits the query again.
			const retrySearch = () => {
				if (searchTerm !== query || searchEpoch !== epoch) return;
				if (
					deferredSections.some(
						(section) =>
							!boardSectionState.loaded[section.id] || !boardSectionState.active[section.id]
					)
				) {
					setTimeout(retrySearch, 80);
					return;
				}
				searchEpoch += 1;
			};
			setTimeout(retrySearch, 80);
			return;
		}
		let matches = 0;
		for (const section of root.querySelectorAll<HTMLElement>('section.ub-section')) {
			if (section.getAttribute('data-ub-node-hidden') === 'true') {
				section.classList.add('ub-search-off');
				continue;
			}
			const header = normalizeSearch(
				[
					section.querySelector('.ub-section-index')?.textContent ?? '',
					section.querySelector('.ub-section-title')?.textContent ?? '',
					section.querySelector('.ub-section-subtitle')?.textContent ?? ''
				].join(' ')
			);
			const headerMatch = header.includes(query);
			const candidates = Array.from(
				section.querySelectorAll<HTMLElement>('.ub-specimen, .ub-preview')
			).filter((item) => !item.parentElement?.closest('.ub-specimen, .ub-preview'));
			let visible = 0;
			for (const item of candidates) {
				if (item.closest('[data-ub-node-hidden="true"]')) {
					item.classList.add('ub-search-off');
					continue;
				}
				const label = item.querySelector('.ub-specimen-label')?.textContent ?? '';
				const match =
					headerMatch || normalizeSearch(`${label} ${item.textContent ?? ''}`).includes(query);
				item.classList.toggle('ub-search-off', !match);
				item.classList.toggle('ub-search-match', match);
				if (match) visible += 1;
			}
			matches += visible;
			section.classList.toggle('ub-search-off', !headerMatch && visible === 0);
		}
		searchMatches = matches;
		searchState = 'done';
		filterVersion = untrack(() => filterVersion) + 1;
		const key = `${epoch}:${query}`;
		if (matches > 0 && lastFitKey !== key) {
			lastFitKey = key;
			requestAnimationFrame(() => {
				fitSearchResults();
			});
		}
	});

	async function waitForSection(id: string): Promise<HTMLElement | null> {
		activateBoardSection(id);
		// Module chunks can take a moment on first visit (especially a cold Vite dev).
		for (let attempt = 0; attempt < 400; attempt += 1) {
			const element = document.getElementById(id);
			if (
				element &&
				element.dataset.deferred === 'false' &&
				!element.querySelector('[data-ub-loading]')
			) {
				return element;
			}
			await new Promise((resolve) => setTimeout(resolve, 20));
		}
		return document.getElementById(id);
	}

	async function jumpTo(id: string) {
		const target = await waitForSection(id);
		await tick();
		if (!target || !viewport) return;
		const viewportRect = viewport.getBoundingClientRect();
		const targetRect = target.getBoundingClientRect();
		const worldX = (targetRect.left - viewportRect.left - panX) / zoom;
		const worldY = (targetRect.top - viewportRect.top - panY) / zoom;
		const worldWidth = targetRect.width / zoom;
		const nextZoom = clamp(Math.min(zoom, (viewportRect.width - 88) / worldWidth), 0.25, 1.25);
		// Instant jump: a 240ms transform animation swept the whole canvas across
		// the viewport and its IntersectionObservers loaded every section in between.
		smooth = false;
		activePreset = null;
		commitCamera(44 - worldX * nextZoom, 112 - worldY * nextZoom, nextZoom);
	}

	function handlePointerDown(event: PointerEvent) {
		if (event.button !== 0) return;
		if (!spaceHeld && isInteractiveTarget(event.target)) return;
		if (!viewport) return;
		panning = true;
		smooth = false;
		suppressClick = true;
		drag.pointerId = event.pointerId;
		drag.startX = event.clientX;
		drag.startY = event.clientY;
		drag.originX = pending.x;
		drag.originY = pending.y;
		drag.moved = false;
		try {
			viewport.setPointerCapture(event.pointerId);
		} catch {
			// Synthetic pointers may not support capture.
		}
		event.preventDefault();
	}

	function handlePointerMove(event: PointerEvent) {
		if (!panning || event.pointerId !== drag.pointerId) return;
		const dx = event.clientX - drag.startX;
		const dy = event.clientY - drag.startY;
		if (Math.abs(dx) + Math.abs(dy) > 3) {
			drag.moved = true;
			activePreset = null;
		}
		pending.x = drag.originX + dx;
		pending.y = drag.originY + dy;
		scheduleCamera();
	}

	function finishPan(event?: PointerEvent) {
		if (!panning) return;
		if (event && event.pointerId !== drag.pointerId) return;
		panning = false;
		flushPendingCamera();
		if (viewport && event && viewport.hasPointerCapture(event.pointerId)) {
			viewport.releasePointerCapture(event.pointerId);
		}
		window.setTimeout(() => (suppressClick = false), 60);
	}

	function handleClickCapture(event: MouseEvent) {
		if (!suppressClick && !spaceHeld) return;
		event.preventDefault();
		event.stopPropagation();
	}

	function persistPanel() {
		try {
			localStorage.setItem('ub-panel-open', panelOpen ? '1' : '0');
			localStorage.setItem('ub-panel-width', String(panelWidth));
			localStorage.setItem('ub-panel-tab', panelTab);
		} catch {
			// Storage can be unavailable (private mode / quota) — the panel still works.
		}
	}

	function togglePanel() {
		panelOpen = !panelOpen;
		persistPanel();
	}

	function resizePanel(next: number) {
		panelWidth = next;
		persistPanel();
	}

	onMount(() => {
		document.documentElement.dataset.ubHydrated = '1';
		isDark = document.documentElement.classList.contains('dark');
		try {
			const storedOpen = localStorage.getItem('ub-panel-open');
			if (storedOpen === '0') panelOpen = false;
			const storedWidth = Number(localStorage.getItem('ub-panel-width'));
			if (Number.isFinite(storedWidth) && storedWidth >= 240 && storedWidth <= 680) {
				panelWidth = storedWidth;
			}
			const storedTab = localStorage.getItem('ub-panel-tab');
			if (storedTab === 'visibility' || storedTab === 'files') panelTab = storedTab;
		} catch {
			// Ignore unavailable storage.
		}
		// Some real page specimens (e.g. BroadcastsListPage) set a route title in <svelte:head>.
		// The board document always keeps its own title.
		document.title = 'UI/UX Board — HEDGEHOG.INC';
		const element = viewport;
		if (!element) return;
		let toolbarObserver: ResizeObserver | undefined;
		if (toolbarEl && typeof ResizeObserver !== 'undefined') {
			toolbarObserver = new ResizeObserver(() => {
				if (toolbarEl) toolbarHeight = toolbarEl.offsetHeight;
			});
			toolbarObserver.observe(toolbarEl);
			toolbarHeight = toolbarEl.offsetHeight;
		}
		const onWheel = (event: WheelEvent) => {
			event.preventDefault();
			const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
			// Faster zoom (previously 0.0014 made a wheel notch change only ~13%).
			// Browser pinch gestures arrive as ctrl+wheel with small deltas — boost them.
			const sensitivity = event.ctrlKey ? 0.008 : 0.003;
			const factor = clamp(Math.exp(-delta * sensitivity), 0.5, 2.2);
			smooth = false;
			activePreset = null;
			zoomAt(factor, event.clientX, event.clientY);
		};
		const onKeyDown = (event: KeyboardEvent) => {
			if (
				event.code === 'Space' &&
				!isEditableTarget(event.target) &&
				!isInteractiveTarget(event.target)
			) {
				event.preventDefault();
				spaceHeld = true;
			}
		};
		const onKeyUp = (event: KeyboardEvent) => {
			if (event.code === 'Space') spaceHeld = false;
		};
		const onBlur = () => {
			spaceHeld = false;
			finishPan();
		};
		element.addEventListener('wheel', onWheel, { passive: false });
		window.addEventListener('keydown', onKeyDown);
		window.addEventListener('keyup', onKeyUp);
		window.addEventListener('blur', onBlur);
		return () => {
			delete document.documentElement.dataset.ubHydrated;
			element.removeEventListener('wheel', onWheel);
			window.removeEventListener('keydown', onKeyDown);
			window.removeEventListener('keyup', onKeyUp);
			window.removeEventListener('blur', onBlur);
			toolbarObserver?.disconnect();
			if (cameraFrame) cancelAnimationFrame(cameraFrame);
			if (noticeTimer) clearTimeout(noticeTimer);
		};
	});
</script>

<svelte:head>
	<title>UI/UX Board — HEDGEHOG.INC</title>
</svelte:head>

<div
	class="ub-root"
	class:ub-debug={debugOutlines}
	class:ub-no-dots={!showDots}
	class:ub-fsd-bounds={fsdBounds}
	data-theme={isDark ? 'dark' : 'light'}
	style={`--ub-panel-offset: ${panelOffset}px; --ub-toolbar-h: ${toolbarHeight}px;`}
>
	<div class="ub-toolbar" bind:this={toolbarEl} role="toolbar" aria-label="Инструменты UI/UX-доски">
		<span class="ub-brand">UI/UX BOARD</span>
		<button
			type="button"
			class="ub-tool-btn ub-panel-toggle"
			class:ub-tool-btn--on={panelOpen}
			aria-pressed={panelOpen}
			onclick={togglePanel}
			title="Показать или скрыть левую панель навигации"
			aria-label="Панель навигации"
		>
			<PanelLeft size={14} aria-hidden="true" />
			<span>Панель</span>
		</button>
		<button
			type="button"
			class="ub-tool-btn ub-seed-toggle"
			class:ub-tool-btn--on={seedMode}
			aria-pressed={seedMode}
			onclick={() => void toggleSeedMode()}
			title="Режим «Наполнение»: собрать доску с нуля по шагам 0–8"
			aria-label="Режим Наполнение"
		>
			<Layers size={14} aria-hidden="true" />
			<span>Наполнение</span>
		</button>
		<label class="ub-tool-btn" title="Переключить светлую и тёмную тему">
			{#if isDark}<Moon size={14} aria-hidden="true" />{:else}<Sun
					size={14}
					aria-hidden="true"
				/>{/if}
			<span>Тёмная</span>
			<Switch
				checked={isDark}
				onCheckedChange={(checked) => applyTheme(checked ? 'dark' : 'light')}
				aria-label="Тёмная тема"
			/>
		</label>
		<span class="ub-tool-sep" aria-hidden="true"></span>
		<label class="ub-tool-btn" title="Подсветить все вложенные DOM-элементы компонентов">
			<ScanLine size={14} aria-hidden="true" />
			<span>Debug Outlines</span>
			<Switch bind:checked={debugOutlines} aria-label="Debug Outlines" />
		</label>
		<label class="ub-tool-btn" title="Показывать зернистость фона доски">
			<span>Точки</span>
			<Switch bind:checked={showDots} aria-label="Показывать точки на фоне" />
		</label>
		{#if !seedMode}
			<span class="ub-tool-sep" aria-hidden="true"></span>
			<div class="ub-tool-group" role="group" aria-label="Происхождение состояний">
				<label class="ub-tool-btn" title="Реальное состояние компонента/пропса">
					<Switch bind:checked={boardVisibility.real} aria-label="Показывать реальные состояния" />
					<span>Есть</span>
				</label>
				<label
					class="ub-tool-btn"
					title="CSS-состояние есть, но на доске форсировано общим оверлеем"
				>
					<Switch
						bind:checked={boardVisibility.forced}
						aria-label="Показывать форсированные состояния"
					/>
					<span>Форс</span>
				</label>
				<label class="ub-tool-btn" title="Состояние или композиция придуманы для доски">
					<Switch
						bind:checked={boardVisibility.mock}
						aria-label="Показывать придуманные состояния"
					/>
					<span>Придумано</span>
				</label>
			</div>
			<span class="ub-tool-sep" aria-hidden="true"></span>
			<label class="ub-search">
				<Search size={14} aria-hidden="true" />
				<input
					bind:this={searchInputEl}
					type="search"
					bind:value={searchInput}
					placeholder="Поиск по доске…"
					aria-label="Поиск по доске"
					autocomplete="off"
					onkeydown={(event) => {
						if (event.key === 'Escape') clearSearch();
					}}
				/>
				{#if searchInput}
					<span class="ub-search-count" aria-live="polite"
						>{searchBusy || searchMatches < 0 ? '…' : searchMatches}</span
					>
					<button
						type="button"
						class="ub-search-clear"
						onclick={clearSearch}
						aria-label="Очистить поиск">×</button
					>
				{/if}
			</label>
			<span class="ub-tool-sep" aria-hidden="true"></span>
			<div class="ub-tool-group" role="group" aria-label="Уровни доски">
				{#each levelLinks as level (level.id)}
					<button
						type="button"
						class="ub-level-btn"
						onclick={() => jumpTo(level.id)}
						aria-label={`Перейти к уровню ${level.label}`}>{level.label}</button
					>
				{/each}
			</div>
		{/if}
		<span class="ub-tool-sep" aria-hidden="true"></span>
		<div class="ub-tool-group" role="group" aria-label="Масштаб">
			<button
				type="button"
				class="ub-tool-btn"
				onclick={() => zoomBy(1 / 1.35)}
				aria-label="Уменьшить масштаб"
			>
				<ZoomOut size={15} aria-hidden="true" />
			</button>
			<span class="ub-zoom-readout" aria-live="polite">{Math.round(zoom * 100)}%</span>
			<button
				type="button"
				class="ub-tool-btn"
				onclick={() => zoomBy(1.35)}
				aria-label="Увеличить масштаб"
			>
				<ZoomIn size={15} aria-hidden="true" />
			</button>
			<button
				type="button"
				class="ub-tool-btn"
				onclick={resetView}
				aria-label="Сбросить масштаб и панораму"
			>
				<RotateCcw size={14} aria-hidden="true" /> Reset
			</button>
		</div>
		<span class="ub-tool-sep" aria-hidden="true"></span>
		<div class="ub-tool-group ub-camera-group" role="group" aria-label="Пресеты камеры">
			<span class="ub-tool-caption">Камера</span>
			{#if seedMode}
				{#each seedCameraGroups as group (group.id)}
					<button
						type="button"
						class="ub-preset-btn"
						class:ub-preset-btn--on={activePreset === group.id}
						aria-pressed={activePreset === group.id}
						title={group.title}
						data-seed-preset={group.id}
						disabled={presetBusy !== null && presetBusy !== group.id}
						onclick={() => void applySeedPreset(group)}>{group.label}</button
					>
				{/each}
			{:else}
				{#each boardCameraGroups as group (group.id)}
					<button
						type="button"
						class="ub-preset-btn"
						class:ub-preset-btn--on={activePreset === group.id}
						aria-pressed={activePreset === group.id}
						title={group.title}
						disabled={presetBusy !== null && presetBusy !== group.id}
						onclick={() => void applyPreset(group)}>{group.label}</button
					>
				{/each}
				<button
					type="button"
					class="ub-preset-btn"
					class:ub-preset-btn--on={activePreset === 'search'}
					aria-pressed={activePreset === 'search'}
					title="Камера к результатам текущего поиска"
					onclick={applySearchPreset}>Результаты поиска</button
				>
			{/if}
		</div>
		<span class="ub-tool-sep" aria-hidden="true"></span>
		<label
			class="ub-tool-btn"
			title="Показать связи «раздел → образцы» в левом поле (SVG, не поверх текста)"
		>
			<Network size={14} aria-hidden="true" />
			<span>Связи</span>
			<Switch bind:checked={showLinks} aria-label="Показывать связи" />
		</label>
		<label class="ub-tool-btn" title="Границы FSD-слоёв: inset box-shadow 1.5px цветом слоя">
			<SquareDashed size={14} aria-hidden="true" />
			<span>Границы FSD</span>
			<Switch bind:checked={fsdBounds} aria-label="Показывать границы FSD" />
		</label>
	</div>

	{#if !seedMode && showEmpty}
		<div class="ub-search-empty" role="status">
			<SearchX size={15} aria-hidden="true" />
			<span>Ничего не найдено по запросу «{searchInput.trim()}».</span>
			<button type="button" class="ub-empty-reset" onclick={clearSearch}>Сбросить фильтр</button>
		</div>
	{:else if !seedMode && searchBusy}
		<div class="ub-search-empty ub-search-empty--busy" role="status">
			<span>Ищем по всем разделам…</span>
		</div>
	{:else if notice}
		<div class="ub-search-empty" role="status"><span>{notice}</span></div>
	{/if}

	<div
		bind:this={viewport}
		class="ub-viewport"
		class:ub-panning={panning}
		onpointerdown={handlePointerDown}
		onpointermove={handlePointerMove}
		onpointerup={finishPan}
		onpointercancel={finishPan}
		onclickcapture={handleClickCapture}
		role="application"
		aria-label="Бесконечная UI/UX-доска. Панорамирование перетаскиванием или пробел плюс перетаскивание, масштаб колесом мыши."
	>
		<div
			class="ub-dot-layer"
			aria-hidden="true"
			style={`background-size: ${24 * zoom}px ${24 * zoom}px; background-position: ${panX}px ${panY}px;`}
		></div>
		<div
			bind:this={plane}
			class="ub-plane"
			class:ub-smooth={smooth}
			class:ub-plane--seed={seedMode}
			style={`transform: translate(${panX}px, ${panY}px) scale(${zoom});`}
		>
			{#if seedMode}
				<SeedScene step={seedStep} {plane} linksEnabled={showLinks} />
			{:else}
				<RefactorStatus />
				<Foundations />
				{#each deferredSections as section (section.id)}
					<LazyBoardSection
						id={section.id}
						index={section.index}
						title={section.title}
						subtitle={section.subtitle}
						load={section.load}
					/>
				{/each}
			{/if}
		</div>
	</div>

	<BoardLinks enabled={showLinks && !seedMode} {plane} {panX} {panY} {zoom} {filterVersion} />

	{#if seedMode}
		<SeedPanel
			open={panelOpen}
			width={panelWidth}
			top={toolbarHeight + 20}
			step={seedStep}
			stepTotal={SEED_LAST_STEP}
			onsubmit={(next) => void setSeedStep(next)}
			onclose={togglePanel}
		/>
	{:else}
		<BoardPanel
			open={panelOpen}
			width={panelWidth}
			top={toolbarHeight + 20}
			bind:tab={panelTab}
			onresize={resizePanel}
			oncollapse={togglePanel}
			onpick={pickFile}
		/>
	{/if}

	<p class="ub-hint">
		{#if seedMode}
			«Наполнение»: шаги 0–8 слева · ЛКМ по фону или Space + drag — панорамирование · колесо мыши —
			масштаб · «Разложить» на узле — decompose-роут
		{:else}
			ЛКМ по фону или Space + drag — панорамирование · колесо мыши — масштаб к курсору · панель
			слева — файлы FSD и видимость узлов
		{/if}
	</p>
	<div class="ub-hud" aria-hidden="true">
		{#if seedMode}
			<span class="ub-hud-seed" data-seed-hud>seed · шаг {seedStep}/{SEED_LAST_STEP}</span>
			<span class="ub-hud-sep"></span>
		{/if}
		<span class="ub-hud-legend">
			<span class="ub-provenance real">real</span>
			<span>реальное</span>
			<span class="ub-provenance forced">forced</span>
			<span>оверлей</span>
			<span class="ub-provenance mock">mock</span>
			<span>композиция</span>
		</span>
		<span class="ub-hud-sep"></span>
		<span>translate({Math.round(panX)}, {Math.round(panY)})</span>
		<span>scale({zoom.toFixed(2)})</span>
	</div>
</div>
