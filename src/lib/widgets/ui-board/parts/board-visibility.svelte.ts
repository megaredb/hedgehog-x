import { untrack } from 'svelte';

export type BoardProvenance = 'real' | 'forced' | 'mock';

export type BoardNodeKind = 'section' | 'specimen' | 'container';

export interface BoardNode {
	id: string;
	/** Parent node id used for the visibility cascade, or null for a root. */
	parentId: string | null;
	label: string;
	kind: BoardNodeKind;
	order: number;
}

/**
 * One visibility map for the whole board. `real`/`forced`/`mock` are the
 * provenance buckets; every registered tree node adds its own boolean key.
 * A node is visible only when it and every ancestor are not switched off, so
 * hiding a parent cascades to descendants while their own switches survive
 * and are honoured again when the parent is switched back on.
 */
export const boardVisibility = $state<Record<string, boolean>>({
	real: true,
	forced: true,
	mock: true
});

/** Registered board nodes (sections, specimens and nested visual containers). */
export const boardNodes = $state<Record<string, BoardNode>>({});

/** Bumped on registry or node-visibility changes so canvas overlays can recompute. */
export const boardRegistry = $state({ version: 0 });

const nodeTokens: Record<string, symbol> = Object.create(null);

export function provenanceVisible(value: BoardProvenance): boolean {
	return boardVisibility[value] !== false;
}

function bumpRegistry(): void {
	boardRegistry.version = untrack(() => boardRegistry.version) + 1;
}

export function registerBoardNode(node: BoardNode): () => void {
	const token = Symbol(node.id);
	nodeTokens[node.id] = token;
	boardNodes[node.id] = node;
	bumpRegistry();
	return () => {
		if (nodeTokens[node.id] !== token) return;
		delete nodeTokens[node.id];
		delete boardNodes[node.id];
		bumpRegistry();
	};
}

export function isBoardNodeVisible(id: string): boolean {
	return boardVisibility[id] !== false;
}

/** Own switch off OR any ancestor switch off. Cycle-safe. */
export function isBoardNodeEffectiveVisible(id: string): boolean {
	let cursor: string | null = id;
	const seen: string[] = [];
	while (cursor && !seen.includes(cursor)) {
		seen.push(cursor);
		if (boardVisibility[cursor] === false) return false;
		cursor = boardNodes[cursor]?.parentId ?? null;
	}
	return true;
}

export function setBoardNodeVisible(id: string, visible: boolean): void {
	boardVisibility[id] = visible;
	bumpRegistry();
}

/** Turns on the node and all of its ancestors so it actually becomes visible. */
export function revealBoardNode(id: string): void {
	let cursor: string | null = id;
	const seen: string[] = [];
	while (cursor && !seen.includes(cursor)) {
		seen.push(cursor);
		setBoardNodeVisible(cursor, true);
		cursor = boardNodes[cursor]?.parentId ?? null;
	}
}

/** Inline eye toggle: hides an effectively visible node, otherwise reveals it. */
export function toggleBoardNodeEffective(id: string): void {
	if (isBoardNodeEffectiveVisible(id)) setBoardNodeVisible(id, false);
	else revealBoardNode(id);
}

export function resetBoardNodeVisibility(): void {
	for (const id of Object.keys(boardNodes)) boardVisibility[id] = true;
	bumpRegistry();
}

/** Number of hidden (effective) registered nodes, used for the panel counter. */
export function countHiddenBoardNodes(): number {
	let hidden = 0;
	for (const id of Object.keys(boardNodes)) {
		if (!isBoardNodeEffectiveVisible(id)) hidden += 1;
	}
	return hidden;
}
