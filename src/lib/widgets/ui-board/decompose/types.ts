import type { Component } from 'svelte';

/** FSD layer of a manifest or one of its parts (same names as the board layer chips). */
export type Layer = 'app' | 'pages' | 'widgets' | 'features' | 'entities' | 'shared';

export type DecomposeKind = 'widget' | 'page';

export interface DecomposePart {
	id: string;
	label: string;
	layer: Layer;
	/** Id of a parent part inside the same manifest. */
	parent?: string;
	/** Svelte component rendered inside the part card. Must mount without store/route context. */
	preview: Component;
	caption?: string;
	pos?: { x: number; y: number };
}

export interface DecomposeManifest {
	id: string;
	kind: DecomposeKind;
	layer: Layer;
	title: string;
	/** Live component rendered on the «Live» tab; data is local mock when the real widget needs a store. */
	live: Component;
	parts: DecomposePart[];
	/** Explicit relations between part ids and/or manifest keys (`kind:id`). */
	links?: Array<[string, string]>;
	size?: { w: number; h: number };
	/** Parent manifest key (`kind:id`) for matryoshka nesting. */
	parent?: string;
	/** Nested widget manifest keys (`kind:id`), shown as nested tabs on the «Live» tab. */
	children?: string[];
}

/** Resolved link endpoint shown on the «Связи» tab. */
export interface DecomposeNodeView {
	id: string;
	label: string;
	kind: 'manifest' | 'part' | 'unknown';
	layer?: Layer;
	href?: string;
}

export const DECOMPOSE_KINDS: readonly DecomposeKind[] = ['widget', 'page'];

export const LAYER_ORDER: readonly Layer[] = [
	'app',
	'pages',
	'widgets',
	'features',
	'entities',
	'shared'
];

/** Registry key of a manifest: `widget:book-tabs`, `page:book-details`. */
export function manifestKey(kind: DecomposeKind, id: string): string {
	return kind + ':' + id;
}

export function isDecomposeKind(value: string): value is DecomposeKind {
	return value === 'widget' || value === 'page';
}
