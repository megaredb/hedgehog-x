<script lang="ts">
	import { onMount } from 'svelte';
	import { Moon, RotateCcw, ScanLine, Sun, ZoomIn, ZoomOut } from '@lucide/svelte';
	import { Switch } from '$lib/shared/ui/switch';
	import { setTheme } from '$lib/features/theme';
	import Foundations from './sections/Foundations.svelte';
	import Primitives from './sections/Primitives.svelte';
	import Entities from './sections/Entities.svelte';
	import Features from './sections/Features.svelte';
	import Widgets from './sections/Widgets.svelte';
	import Chrome from './sections/Chrome.svelte';
	import ModalGallery from './sections/ModalGallery.svelte';
	import Inventory from './sections/Inventory.svelte';
	import PageGallery from './sections/PageGallery.svelte';
	import Mobile from './sections/Mobile.svelte';
	import { boardVisibility } from './parts/board-visibility.svelte';
	import './ui-board.css';

	const levelLinks = [
		{ id: 'level-tokens', label: 'tokens' },
		{ id: 'level-shared-ui', label: 'shared/ui' },
		{ id: 'level-entities', label: 'entities' },
		{ id: 'level-features', label: 'features' },
		{ id: 'level-widgets', label: 'widgets' },
		{ id: 'level-chrome', label: 'chrome' },
		{ id: 'level-modals', label: 'modals' },
		{ id: 'level-inventory', label: 'inventory' },
		{ id: 'level-pages', label: 'pages' },
		{ id: 'level-mobile', label: 'mobile' }
	] as const;

	let viewport = $state<HTMLDivElement | null>(null);
	let panX = $state(0);
	let panY = $state(0);
	let zoom = $state(1);
	let panning = $state(false);
	let spaceHeld = $state(false);
	let smooth = $state(false);
	let debugOutlines = $state(false);
	let isDark = $state(true);
	let suppressClick = false;
	let smoothTimer: ReturnType<typeof setTimeout> | undefined;
	const drag = { pointerId: -1, startX: 0, startY: 0, originX: 0, originY: 0, moved: false };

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

	function setSmooth() {
		smooth = true;
		if (smoothTimer) clearTimeout(smoothTimer);
		smoothTimer = setTimeout(() => (smooth = false), 240);
	}

	function zoomAt(factor: number, clientX: number, clientY: number) {
		if (!viewport) return;
		const rect = viewport.getBoundingClientRect();
		const px = clientX - rect.left;
		const py = clientY - rect.top;
		const next = clamp(zoom * factor, 0.2, 2.6);
		if (next === zoom) return;
		panX = px - ((px - panX) * next) / zoom;
		panY = py - ((py - panY) * next) / zoom;
		zoom = next;
	}

	function zoomBy(factor: number) {
		if (!viewport) return;
		const rect = viewport.getBoundingClientRect();
		smooth = false;
		zoomAt(factor, rect.left + rect.width / 2, rect.top + rect.height / 2);
	}

	function resetView() {
		setSmooth();
		zoom = 1;
		panX = 0;
		panY = 0;
	}

	function jumpTo(id: string) {
		const target = document.getElementById(id);
		if (!target || !viewport) return;
		const viewportRect = viewport.getBoundingClientRect();
		const targetRect = target.getBoundingClientRect();
		const worldX = (targetRect.left - viewportRect.left - panX) / zoom;
		const worldY = (targetRect.top - viewportRect.top - panY) / zoom;
		const worldWidth = targetRect.width / zoom;
		const nextZoom = clamp(Math.min(zoom, (viewportRect.width - 88) / worldWidth), 0.25, 1.25);
		setSmooth();
		panX = 44 - worldX * nextZoom;
		panY = 112 - worldY * nextZoom;
		zoom = nextZoom;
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
		drag.originX = panX;
		drag.originY = panY;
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
		if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
		panX = drag.originX + dx;
		panY = drag.originY + dy;
	}

	function finishPan(event?: PointerEvent) {
		if (!panning) return;
		if (event && event.pointerId !== drag.pointerId) return;
		panning = false;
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

	onMount(() => {
		isDark = document.documentElement.classList.contains('dark');
		const element = viewport;
		if (!element) return;
		const onWheel = (event: WheelEvent) => {
			event.preventDefault();
			const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
			const factor = Math.exp(-delta * 0.0014);
			smooth = false;
			zoomAt(factor, event.clientX, event.clientY);
		};
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.code === 'Space' && !isEditableTarget(event.target)) {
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
			element.removeEventListener('wheel', onWheel);
			window.removeEventListener('keydown', onKeyDown);
			window.removeEventListener('keyup', onKeyUp);
			window.removeEventListener('blur', onBlur);
			if (smoothTimer) clearTimeout(smoothTimer);
		};
	});
</script>

<svelte:head>
	<title>UI/UX Board — HEDGEHOG.INC</title>
</svelte:head>

<div class="ub-root" class:ub-debug={debugOutlines}>
	<div class="ub-toolbar" role="toolbar" aria-label="Инструменты UI/UX-доски">
		<span class="ub-brand">UI/UX BOARD</span>
		<div class="ub-tool-group" role="group" aria-label="Тема">
			<button
				type="button"
				class="ub-tool-btn"
				aria-pressed={!isDark}
				onclick={() => applyTheme('light')}
				aria-label="Светлая тема"
			>
				<Sun size={14} aria-hidden="true" /> Светлая
			</button>
			<button
				type="button"
				class="ub-tool-btn"
				aria-pressed={isDark}
				onclick={() => applyTheme('dark')}
				aria-label="Тёмная тема"
			>
				<Moon size={14} aria-hidden="true" /> Тёмная
			</button>
		</div>
		<span class="ub-tool-sep" aria-hidden="true"></span>
		<label class="ub-tool-btn" title="Подсветить все вложенные DOM-элементы компонентов">
			<ScanLine size={14} aria-hidden="true" />
			<span>Debug Outlines</span>
			<Switch bind:checked={debugOutlines} aria-label="Debug Outlines" />
		</label>
		<span class="ub-tool-sep" aria-hidden="true"></span>
		<div class="ub-tool-group" role="group" aria-label="Происхождение состояний">
			<label class="ub-tool-btn" title="Реальное состояние компонента/пропса">
				<Switch bind:checked={boardVisibility.real} aria-label="Показывать реальные состояния" />
				<span>Есть</span>
			</label>
			<label class="ub-tool-btn" title="CSS-состояние есть, но на доске форсировано общим оверлеем">
				<Switch
					bind:checked={boardVisibility.forced}
					aria-label="Показывать форсированные состояния"
				/>
				<span>Форс</span>
			</label>
			<label class="ub-tool-btn" title="Состояние или композиция придуманы для доски">
				<Switch bind:checked={boardVisibility.mock} aria-label="Показывать придуманные состояния" />
				<span>Придумано</span>
			</label>
		</div>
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
		<span class="ub-tool-sep" aria-hidden="true"></span>
		<div class="ub-tool-group" role="group" aria-label="Масштаб">
			<button
				type="button"
				class="ub-tool-btn"
				onclick={() => zoomBy(1 / 1.2)}
				aria-label="Уменьшить масштаб"
			>
				<ZoomOut size={15} aria-hidden="true" />
			</button>
			<span class="ub-zoom-readout" aria-live="polite">{Math.round(zoom * 100)}%</span>
			<button
				type="button"
				class="ub-tool-btn"
				onclick={() => zoomBy(1.2)}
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
	</div>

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
			class="ub-plane"
			class:ub-smooth={smooth}
			style={`transform: translate(${panX}px, ${panY}px) scale(${zoom});`}
		>
			<Foundations />
			<Primitives />
			<Entities />
			<Features />
			<Widgets />
			<Chrome />
			<ModalGallery />
			<Inventory />
			<PageGallery />
			<Mobile />
		</div>
	</div>

	<p class="ub-hint">
		ЛКМ по фону или Space + drag — панорамирование · колесо мыши — масштаб к курсору
	</p>
	<div class="ub-hud" aria-hidden="true">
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
