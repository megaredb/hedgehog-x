<script lang="ts">
	import { boardSectionLayer, boardSectionRank, type BoardLayer } from './board-layers';
	import {
		boardNodes,
		boardRegistry,
		isBoardNodeEffectiveVisible
	} from './board-visibility.svelte';
	import { boardSectionState } from './board-lazy-state.svelte';

	interface LinkPath {
		id: string;
		d: string;
		layer: BoardLayer;
	}

	let {
		enabled,
		plane,
		panX,
		panY,
		zoom,
		filterVersion
	}: {
		enabled: boolean;
		plane: HTMLElement | null;
		panX: number;
		panY: number;
		zoom: number;
		/** Bumped after every search-filter pass so links follow the filtered nodes. */
		filterVersion: number;
	} = $props();

	let paths = $state<LinkPath[]>([]);

	function round(value: number): string {
		return String(Math.round(value * 10) / 10);
	}

	function computeLinks(root: HTMLElement): LinkPath[] {
		const rootRect = root.getBoundingClientRect();
		if (rootRect.width === 0 || root.offsetWidth === 0) return [];
		const scale = rootRect.width / root.offsetWidth;
		const toWorldLeft = (value: number) => (value - rootRect.left) / scale;
		const toWorldTop = (value: number) => (value - rootRect.top) / scale;
		const nodes = Object.values(boardNodes);
		const sections = nodes
			.filter((node) => node.kind === 'section')
			.sort((a, b) => boardSectionRank(a.id) - boardSectionRank(b.id));
		const result: LinkPath[] = [];

		for (const section of sections) {
			if (!isBoardNodeEffectiveVisible(section.id)) continue;
			const sectionEl = root.querySelector<HTMLElement>(`section#${CSS.escape(section.id)}`);
			if (!sectionEl) continue;
			const head = sectionEl.querySelector<HTMLElement>(':scope > .ub-section-head');
			if (!head) continue;
			const headRect = head.getBoundingClientRect();
			const sectionRect = sectionEl.getBoundingClientRect();
			const spineX = toWorldLeft(sectionRect.left) - 24;
			const spineTop = toWorldTop(headRect.bottom) + 12;
			const children: { id: string; x: number; y: number }[] = [];
			for (const node of nodes) {
				if (node.parentId !== section.id || node.kind === 'section') continue;
				if (!isBoardNodeEffectiveVisible(node.id)) continue;
				const childEl = root.querySelector<HTMLElement>(
					`[data-ub-node-id="${CSS.escape(node.id)}"]`
				);
				if (!childEl || childEl.closest('.ub-search-off')) continue;
				const labelEl = childEl.querySelector<HTMLElement>('.ub-specimen-label') ?? childEl;
				const labelRect = labelEl.getBoundingClientRect();
				const childRect = childEl.getBoundingClientRect();
				children.push({
					id: node.id,
					x: toWorldLeft(childRect.left) - 8,
					y: toWorldTop(labelRect.top + Math.min(12, labelRect.height / 2))
				});
			}
			if (children.length === 0) continue;
			children.sort((a, b) => a.y - b.y);
			const layer = boardSectionLayer(section.id);
			const lastY = Math.max(spineTop + 6, ...children.map((child) => child.y));
			result.push({
				id: `spine:${section.id}`,
				d: `M ${round(spineX)} ${round(spineTop)} L ${round(spineX)} ${round(lastY)}`,
				layer
			});
			for (const child of children) {
				const startY = Math.max(spineTop, child.y - 12);
				const midX = spineX + Math.min(6, Math.max(0, (child.x - spineX) / 2));
				result.push({
					id: `branch:${section.id}:${child.id}`,
					d: `M ${round(spineX)} ${round(startY)} C ${round(spineX)} ${round(child.y)} ${round(midX)} ${round(child.y)} ${round(child.x)} ${round(child.y)}`,
					layer
				});
			}
		}
		return result;
	}

	// Geometry is recomputed only when the layout/filter registry changes, never on
	// pan/zoom frames: the fixed SVG group is transformed by the camera instead.
	$effect(() => {
		const root = plane;
		const on = enabled;
		void filterVersion;
		void boardRegistry.version;
		void boardSectionState.version;
		void boardSectionState.loadedVersion;
		if (!on || !root || typeof window === 'undefined') {
			paths = [];
			return;
		}
		let frame = 0;
		const schedule = () => {
			if (frame) return;
			frame = requestAnimationFrame(() => {
				frame = 0;
				paths = computeLinks(root);
			});
		};
		const observer =
			typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => schedule());
		observer?.observe(root);
		window.addEventListener('resize', schedule);
		schedule();
		return () => {
			if (frame) cancelAnimationFrame(frame);
			observer?.disconnect();
			window.removeEventListener('resize', schedule);
		};
	});
</script>

{#if enabled && paths.length > 0}
	<svg class="ub-links" width="100%" height="100%" aria-hidden="true" focusable="false">
		<g transform={`translate(${panX} ${panY}) scale(${zoom})`}>
			{#each paths as link (link.id)}
				<path d={link.d} class="ub-link ub-link--{link.layer}" vector-effect="non-scaling-stroke" />
			{/each}
		</g>
	</svg>
{/if}

<style>
	.ub-links {
		position: fixed;
		inset: 0;
		z-index: 2;
		width: 100%;
		height: 100%;
		overflow: hidden;
		pointer-events: none;
	}
	.ub-link {
		fill: none;
		stroke: var(--ub-link-color, var(--ub-layer-app));
		stroke-width: 1.4;
		stroke-linecap: round;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}
	.ub-link--app {
		--ub-link-color: var(--ub-layer-app);
	}
	.ub-link--shared {
		--ub-link-color: var(--ub-layer-shared);
	}
	.ub-link--entities {
		--ub-link-color: var(--ub-layer-entities);
	}
	.ub-link--features {
		--ub-link-color: var(--ub-layer-features);
	}
	.ub-link--widgets {
		--ub-link-color: var(--ub-layer-widgets);
	}
	.ub-link--pages {
		--ub-link-color: var(--ub-layer-pages);
	}
</style>
