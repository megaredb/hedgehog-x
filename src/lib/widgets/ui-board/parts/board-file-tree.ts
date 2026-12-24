// Pure file-tree model for the board navigation panel. Kept free of DOM and
// runes so it is trivially testable and SSR-safe.

export type BoardFileNodeKind = 'layer' | 'module' | 'leaf';

export interface BoardFileNode {
	id: string;
	kind: BoardFileNodeKind;
	label: string;
	/** Full repo-relative path for leaves. */
	path?: string;
	depth: number;
	count: number;
	children: BoardFileNode[];
}

export interface BoardFileTreeModel {
	roots: BoardFileNode[];
	leafCount: number;
}

export interface BoardFileRow {
	id: string;
	kind: BoardFileNodeKind;
	label: string;
	path?: string;
	depth: number;
	count: number;
	hasChildren: boolean;
	collapsed: boolean;
}

const LAYER_RANK = new Map<string, number>([
	['shared', 0],
	['entities', 1],
	['features', 2],
	['widgets', 3],
	['pages', 4],
	['app', 5],
	['server', 6],
	['constants', 7],
	['lib', 8]
]);

/** Branches larger than this are folded until the user opens them. */
export const BOARD_FILE_BRANCH_FOLD = 30;

interface FilePathParts {
	layer: string;
	module: string;
	part: string;
}

export function splitBoardFilePath(path: string): FilePathParts {
	const withoutSrc = path.startsWith('src/') ? path.slice(4) : path;
	const segments = withoutSrc.split('/').filter(Boolean);
	let layer = 'src';
	let rest = segments;
	if (segments[0] === 'lib') {
		if (segments.length > 2) {
			layer = segments[1] ?? 'lib';
			rest = segments.slice(2);
		} else {
			layer = 'lib';
			rest = segments.slice(1);
		}
	} else if (segments[0] === 'routes') {
		layer = 'routes';
		rest = segments.slice(1);
	} else if (segments.length > 1) {
		layer = segments[0] ?? 'src';
		rest = segments.slice(1);
	}
	if (rest.length === 0) return { layer, module: '(root)', part: layer };
	if (rest.length === 1) return { layer, module: '(root)', part: rest[0] ?? '' };
	return {
		layer,
		module: rest[0] ?? '(root)',
		part: rest.slice(1).join('/')
	};
}

function layerRank(layer: string): number {
	if (layer === 'routes') return 100;
	return LAYER_RANK.get(layer) ?? 50;
}

function compareLabels(a: string, b: string): number {
	if (a === '(root)') return -1;
	if (b === '(root)') return 1;
	return a.localeCompare(b, 'ru');
}

export function buildBoardFileTree(paths: readonly string[]): BoardFileTreeModel {
	const unique = [...new Set(paths)].sort();
	const layers = new Map<string, BoardFileNode>();
	const modules = new Map<string, BoardFileNode>();
	let leafCount = 0;
	for (const path of unique) {
		const { layer, module, part } = splitBoardFilePath(path);
		let layerNode = layers.get(layer);
		if (!layerNode) {
			layerNode = {
				id: `layer:${layer}`,
				kind: 'layer',
				label: layer,
				depth: 0,
				count: 0,
				children: []
			};
			layers.set(layer, layerNode);
		}
		const moduleKey = `${layer}\u0000${module}`;
		let moduleNode = modules.get(moduleKey);
		if (!moduleNode) {
			moduleNode = {
				id: `module:${layer}/${module}`,
				kind: 'module',
				label: module,
				depth: 1,
				count: 0,
				children: []
			};
			modules.set(moduleKey, moduleNode);
			layerNode.children.push(moduleNode);
		}
		moduleNode.children.push({
			id: `file:${path}`,
			kind: 'leaf',
			label: part,
			path,
			depth: 2,
			count: 1,
			children: []
		});
		moduleNode.count += 1;
		layerNode.count += 1;
		leafCount += 1;
	}
	const roots = [...layers.values()].sort(
		(a, b) => layerRank(a.label) - layerRank(b.label) || a.label.localeCompare(b.label, 'ru')
	);
	for (const layer of roots) {
		layer.children.sort((a, b) => compareLabels(a.label, b.label));
		for (const moduleNode of layer.children) {
			moduleNode.children.sort((a, b) => compareLabels(a.label, b.label));
		}
	}
	return { roots, leafCount };
}

/** Large branches folded by default: every layer, and modules above the fold size. */
export function defaultCollapsedBoardFileNodes(model: BoardFileTreeModel): Set<string> {
	const collapsed = new Set<string>();
	for (const layer of model.roots) {
		collapsed.add(layer.id);
		for (const moduleNode of layer.children) {
			if (moduleNode.count > BOARD_FILE_BRANCH_FOLD) collapsed.add(moduleNode.id);
		}
	}
	return collapsed;
}

function branchRow(node: BoardFileNode, collapsed: boolean): BoardFileRow {
	return {
		id: node.id,
		kind: node.kind,
		label: node.label,
		path: node.path,
		depth: node.depth,
		count: node.count,
		hasChildren: node.kind !== 'leaf',
		collapsed
	};
}

/**
 * Flattens the tree into visible rows. With a filter every matching branch is
 * expanded (collapsed state is ignored), so the virtualized list only receives
 * rows that actually match the query.
 */
export function flattenBoardFileTree(
	model: BoardFileTreeModel,
	collapsed: ReadonlySet<string>,
	filter: string
): { rows: BoardFileRow[]; matchCount: number } {
	const tokens = filter
		.toLowerCase()
		.split(/\s+/)
		.map((token) => token.trim())
		.filter(Boolean);
	const hasFilter = tokens.length > 0;
	const matches = (text: string): boolean => tokens.every((token) => text.includes(token));
	const rows: BoardFileRow[] = [];
	let matchCount = 0;

	const visit = (node: BoardFileNode, inherited: boolean): BoardFileRow[] => {
		if (node.kind === 'leaf') {
			if (hasFilter && !inherited && !matches((node.path ?? node.label).toLowerCase())) {
				return [];
			}
			if (hasFilter) matchCount += 1;
			return [branchRow(node, false)];
		}
		const selfHit = hasFilter && matches(node.label.toLowerCase());
		const children = node.children.flatMap((child) => visit(child, inherited || selfHit));
		if (hasFilter && !selfHit && children.length === 0) return [];
		const expanded = hasFilter ? true : !collapsed.has(node.id);
		return expanded ? [branchRow(node, false), ...children] : [branchRow(node, true)];
	};

	for (const root of model.roots) {
		if (hasFilter) {
			const selfHit = matches(root.label.toLowerCase());
			const branchRows = visit(root, selfHit);
			rows.push(...branchRows);
		} else {
			rows.push(...visit(root, false));
		}
	}
	return { rows, matchCount: hasFilter ? matchCount : model.leafCount };
}

/** Query typed into the board search when a file leaf is picked. */
export function boardFileSearchQuery(path: string): string {
	if (path.startsWith('src/lib/')) return path.slice('src/lib/'.length);
	if (path.startsWith('src/')) return path.slice('src/'.length);
	return path;
}
