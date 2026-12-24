<script lang="ts">
	import { seedEdges, seedNodes } from './seed-model';

	interface Box {
		left: number;
		top: number;
		right: number;
		bottom: number;
	}
	interface LinkPath {
		id: string;
		from: string;
		to: string;
		d: string;
		layer: string;
	}

	let { plane, step }: { plane: HTMLElement | null; step: number } = $props();

	let paths = $state<LinkPath[]>([]);
	let size = $state({ width: 3400, height: 2600 });

	function r(value: number): string {
		return String(Math.round(value * 10) / 10);
	}

	function curve(a: Box, b: Box): string {
		const acx = (a.left + a.right) / 2;
		const acy = (a.top + a.bottom) / 2;
		const bcx = (b.left + b.right) / 2;
		const bcy = (b.top + b.bottom) / 2;
		const dx = bcx - acx;
		const dy = bcy - acy;
		if (Math.abs(dx) >= Math.abs(dy)) {
			const dir = dx >= 0 ? 1 : -1;
			const x1 = dir > 0 ? a.right : a.left;
			const x2 = dir > 0 ? b.left : b.right;
			const off = Math.max(48, Math.abs(x2 - x1) * 0.45);
			return `M ${r(x1)} ${r(acy)} C ${r(x1 + dir * off)} ${r(acy)}, ${r(x2 - dir * off)} ${r(bcy)}, ${r(x2)} ${r(bcy)}`;
		}
		const dir = dy >= 0 ? 1 : -1;
		const y1 = dir > 0 ? a.bottom : a.top;
		const y2 = dir > 0 ? b.top : b.bottom;
		const off = Math.max(40, Math.abs(y2 - y1) * 0.45);
		return `M ${r(acx)} ${r(y1)} C ${r(acx)} ${r(y1 + dir * off)}, ${r(bcx)} ${r(y2 - dir * off)}, ${r(bcx)} ${r(y2)}`;
	}

	function compute(root: HTMLElement): LinkPath[] {
		const rootRect = root.getBoundingClientRect();
		if (rootRect.width === 0 || root.offsetWidth === 0) return [];
		const scale = rootRect.width / root.offsetWidth;
		const boxes: Record<string, Box> = {};
		for (const element of root.querySelectorAll<HTMLElement>('.ub-seed-node')) {
			const id = element.dataset.seedNode;
			if (!id) continue;
			const rect = element.getBoundingClientRect();
			boxes[id] = {
				left: (rect.left - rootRect.left) / scale,
				top: (rect.top - rootRect.top) / scale,
				right: (rect.right - rootRect.left) / scale,
				bottom: (rect.bottom - rootRect.top) / scale
			};
		}
		const layers: Record<string, string> = {};
		for (const node of seedNodes) layers[node.id] = node.layer;
		const result: LinkPath[] = [];
		for (const edge of seedEdges) {
			const fromBox = boxes[edge.from];
			const toBox = boxes[edge.to];
			if (!fromBox || !toBox) continue;
			result.push({
				id: `${edge.from}->${edge.to}`,
				from: edge.from,
				to: edge.to,
				d: curve(fromBox, toBox),
				layer: layers[edge.from] ?? 'app'
			});
		}
		return result;
	}

	$effect(() => {
		const root = plane;
		void step;
		if (!root || typeof window === 'undefined') {
			paths = [];
			return;
		}
		let frame = 0;
		const schedule = () => {
			if (frame) return;
			frame = requestAnimationFrame(() => {
				frame = 0;
				size = { width: root.offsetWidth, height: root.offsetHeight };
				paths = compute(root);
			});
		};
		const observer =
			typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => schedule());
		observer?.observe(root);
		for (const element of root.querySelectorAll<HTMLElement>('.ub-seed-node')) {
			observer?.observe(element);
		}
		window.addEventListener('resize', schedule);
		schedule();
		return () => {
			if (frame) cancelAnimationFrame(frame);
			observer?.disconnect();
			window.removeEventListener('resize', schedule);
		};
	});
</script>

{#if paths.length > 0}
	<svg
		class="ub-seed-links"
		width={size.width}
		height={size.height}
		viewBox={`0 0 ${size.width} ${size.height}`}
		aria-hidden="true"
		focusable="false"
	>
		{#each paths as path (path.id)}
			<path
				d={path.d}
				class="ub-seed-link ub-seed-link--{path.layer}"
				data-seed-edge={path.id}
				vector-effect="non-scaling-stroke"
			/>
		{/each}
	</svg>
{/if}

<style>
	.ub-seed-links {
		position: absolute;
		top: 0;
		left: 0;
		z-index: 1;
		overflow: visible;
		pointer-events: none;
	}
	.ub-seed-link {
		fill: none;
		stroke: var(--ub-link-color, var(--ub-layer-app));
		stroke-width: 1.4;
		stroke-linecap: round;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}
	.ub-seed-link--app {
		--ub-link-color: var(--ub-layer-app);
	}
	.ub-seed-link--shared {
		--ub-link-color: var(--ub-layer-shared);
	}
	.ub-seed-link--entities {
		--ub-link-color: var(--ub-layer-entities);
	}
	.ub-seed-link--features {
		--ub-link-color: var(--ub-layer-features);
	}
	.ub-seed-link--widgets {
		--ub-link-color: var(--ub-layer-widgets);
	}
	.ub-seed-link--pages {
		--ub-link-color: var(--ub-layer-pages);
	}
</style>
