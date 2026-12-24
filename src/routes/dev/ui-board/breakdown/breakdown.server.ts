import fs from 'node:fs';
import path from 'node:path';

const SOURCE_PREFIXES = ['src/lib/', 'src/routes/'];
const SOURCE_EXTENSION_RE = /\.(?:svelte|ts|css)$/;
const ICON_MODULE = '$lib/shared/ui/brand-icons';

/**
 * Semantic Tailwind utility families recognised inside the dependency closure.
 * The family is the intent token (primary, success, destructive, ...), not the
 * utility prefix (bg-, text-, border-, ...).
 */
const SEMANTIC_FAMILIES = [
	'primary',
	'secondary',
	'destructive',
	'success',
	'warning',
	'info',
	'muted',
	'accent',
	'card',
	'popover',
	'background',
	'foreground',
	'border',
	'input',
	'ring',
	'chart',
	'sidebar'
] as const;

const UTILITY_PREFIXES = [
	'bg',
	'text',
	'border',
	'ring',
	'from',
	'to',
	'via',
	'fill',
	'stroke',
	'outline',
	'divide',
	'shadow',
	'decoration',
	'caret',
	'accent'
] as const;

const SEMANTIC_UTILITY_RE = new RegExp(
	`\\b(?:${UTILITY_PREFIXES.join('|')})-(?:${SEMANTIC_FAMILIES.join('|')})(?:-[a-z0-9]+)*(?:\\/[0-9.]+)?`,
	'g'
);

export interface BreakdownNode {
	path: string;
	bytes: number;
	imports: string[];
}

export interface BreakdownIcon {
	name: string;
	from: string;
}

export interface BreakdownToken {
	name: string;
	count: number;
	files: number;
	fromLayout: boolean;
	value?: string;
}

export interface BreakdownFamily {
	family: string;
	count: number;
	classes: { name: string; count: number }[];
}

export interface BreakdownTreeItem {
	path: string;
	depth: number;
	kind: 'branch' | 'leaf' | 'cycle' | 'shared';
	children: number;
}

export interface BreakdownData {
	source: string;
	routePath: string | null;
	nodes: BreakdownNode[];
	totalBytes: number;
	inventory: { group: string; files: string[] }[];
	sharedUi: string[];
	icons: { lucide: BreakdownIcon[]; brand: BreakdownIcon[]; local: BreakdownIcon[] };
	tokens: {
		used: BreakdownToken[];
		totalRefs: number;
		layoutCount: number;
		localCount: number;
	};
	families: BreakdownFamily[];
	tree: BreakdownTreeItem[];
	unresolved: { from: string; spec: string }[];
}

function toPosix(value: string): string {
	return value.split(path.sep).join('/');
}

function getRepoRoot(): string {
	return process.cwd();
}

export function listBreakdownSources(root = getRepoRoot()): string[] {
	const out: string[] = [];
	const walk = (dir: string) => {
		let entries: fs.Dirent[];
		try {
			entries = fs.readdirSync(dir, { withFileTypes: true });
		} catch {
			return;
		}
		for (const entry of entries) {
			const full = path.join(dir, entry.name);
			if (entry.isDirectory()) walk(full);
			else if (entry.isFile() && SOURCE_EXTENSION_RE.test(entry.name)) {
				out.push(toPosix(path.relative(root, full)));
			}
		}
	};
	for (const prefix of SOURCE_PREFIXES) walk(path.join(root, prefix));
	return out.sort();
}

/** Normalise a raw ?file= / ?routeFile= value; null when it leaves src/lib|src/routes. */
export function normalizeSourcePath(raw: string): string | null {
	let value = raw.trim();
	if (!value || value.includes('\0')) return null;
	value = value.replaceAll('\\', '/');
	value = value.split(/[?#]/, 1)[0];
	if (value.startsWith('./')) value = value.slice(2);
	if (value.startsWith('/')) value = value.slice(1);
	const normalized = path.posix.normalize(value);
	if (!normalized || normalized.startsWith('..') || path.posix.isAbsolute(normalized)) return null;
	if (!/^src\/(?:lib|routes)\/.+\.(?:svelte|ts|css)$/.test(normalized)) return null;
	return normalized;
}

export function normalizeRoutePath(raw: string): string | null {
	let value = raw.trim();
	if (!value) return null;
	if (/^https?:\/\//i.test(value)) {
		try {
			value = new URL(value).pathname;
		} catch {
			return null;
		}
	}
	value = value.split(/[?#]/, 1)[0];
	if (!value.startsWith('/')) value = '/' + value;
	value = value.replace(/\/{2,}/g, '/');
	if (value.length > 1 && value.endsWith('/')) value = value.slice(0, -1);
	const segments = value.split('/').slice(1);
	if (segments.some((segment) => segment === '..' || segment === '.')) return null;
	return value;
}

function routeFilePattern(file: string): string[] | null {
	const match = /^src\/routes\/(.*?)(?:\/)?\+page(?:@[^/]*)?\.svelte$/.exec(file);
	if (!match) return null;
	const dir = match[1] ?? '';
	return dir
		.split('/')
		.filter(Boolean)
		.filter((segment) => !(segment.startsWith('(') && segment.endsWith(')')));
}

function matchRoute(pattern: string[], requested: string[]): { matched: boolean; score: number } {
	let pi = 0;
	let ri = 0;
	let score = 0;
	while (pi < pattern.length) {
		const part = pattern[pi];
		const optionalRest = /^\[\[\.\.\.(.+)\]\]$/.test(part);
		const rest = /^\[\.\.\.(.+)\]$/.test(part);
		const optionalParam = /^\[\[(.+)\]\]$/.test(part);
		const param = /^\[(.+)\]$/.test(part);
		if (optionalRest) return { matched: true, score };
		if (rest) return { matched: true, score };
		if (optionalParam) {
			if (ri < requested.length) {
				ri += 1;
				score += 0.1;
			}
			pi += 1;
			continue;
		}
		if (param) {
			if (ri >= requested.length) return { matched: false, score };
			ri += 1;
			score += 0.1;
			pi += 1;
			continue;
		}
		if (ri >= requested.length || requested[ri] !== part) return { matched: false, score };
		ri += 1;
		score += 2;
		pi += 1;
	}
	return { matched: ri === requested.length, score };
}

export function resolvePageSource(
	pageRaw: string,
	root = getRepoRoot(),
	knownFiles?: Set<string>
): { source: string; routePath: string } | null {
	const routePath = normalizeRoutePath(pageRaw);
	if (!routePath) return null;
	const files = knownFiles ?? new Set(listBreakdownSources(root));
	const requested = routePath.split('/').filter(Boolean);
	let best: { source: string; score: number } | null = null;
	for (const file of files) {
		const pattern = routeFilePattern(file);
		if (!pattern) continue;
		const result = matchRoute(pattern, requested);
		if (!result.matched) continue;
		if (!best || result.score > best.score) best = { source: file, score: result.score };
	}
	if (!best) return null;
	return { source: best.source, routePath };
}

export interface BreakdownEntryInput {
	file?: string | null;
	routeFile?: string | null;
	page?: string | null;
}

export function resolveBreakdownEntry(
	input: BreakdownEntryInput,
	root = getRepoRoot()
): { source: string; routePath: string | null } | null {
	const files = new Set(listBreakdownSources(root));
	for (const raw of [input.file, input.routeFile]) {
		if (!raw) continue;
		const rel = normalizeSourcePath(raw);
		if (rel && files.has(rel)) return { source: rel, routePath: null };
	}
	if (input.page) {
		const resolved = resolvePageSource(input.page, root, files);
		if (resolved) return { source: resolved.source, routePath: resolved.routePath };
	}
	return null;
}

function extractScriptText(rel: string, text: string): string {
	if (!rel.endsWith('.svelte')) return text;
	const scripts: string[] = [];
	for (const match of text.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) scripts.push(match[1]);
	return scripts.join('\n');
}

function extractStyleText(rel: string, text: string): string {
	if (!rel.endsWith('.svelte')) return rel.endsWith('.css') ? text : '';
	const styles: string[] = [];
	for (const match of text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) styles.push(match[1]);
	return styles.join('\n');
}

function extractImportSpecifiers(rel: string, text: string): string[] {
	const specifiers = new Set<string>();
	const add = (spec: string) => {
		const clean = spec.trim();
		if (clean) specifiers.add(clean);
	};
	if (rel.endsWith('.css')) {
		for (const match of text.matchAll(/@import\s+(?:url\(\s*)?['"]([^'"\n]+)['"]/g)) add(match[1]);
		for (const match of text.matchAll(/@import\s+url\(\s*([^)'"\s]+)\s*\)/g)) add(match[1]);
		return [...specifiers];
	}
	const scripts = extractScriptText(rel, text);
	for (const match of scripts.matchAll(
		/\b(?:import|export)\s+(?:type\s+)?[\w$*{}\s,]*?\s+from\s*['"]([^'"\n]+)['"]/g
	)) {
		add(match[1]);
	}
	for (const match of scripts.matchAll(/\bimport\s+['"]([^'"\n]+)['"]/g)) add(match[1]);
	for (const match of scripts.matchAll(/\bimport\s*\(\s*['"]([^'"\n]+)['"]\s*\)/g)) add(match[1]);
	if (rel.endsWith('.svelte')) {
		const styles = extractStyleText(rel, text);
		for (const match of styles.matchAll(/@import\s+(?:url\(\s*)?['"]([^'"\n]+)['"]/g))
			add(match[1]);
	}
	return [...specifiers];
}

function resolveImportSpecifier(fromRel: string, spec: string, files: Set<string>): string | null {
	let target = spec.split('?')[0].split('#')[0].trim();
	if (!target) return null;
	if (target.startsWith('$lib/')) target = 'src/lib/' + target.slice(5);
	else if (target === '$lib') target = 'src/lib';
	else if (target.startsWith('/src/')) target = target.slice(1);
	else if (target.startsWith('.')) {
		target = path.posix.normalize(path.posix.join(path.posix.dirname(fromRel), target));
	} else return null;
	if (!target.startsWith('src/lib/') && !target.startsWith('src/routes/')) return null;
	const stems = [target];
	if (/\.(?:js|mjs)$/.test(target)) stems.unshift(target.replace(/\.(?:js|mjs)$/, ''));
	const candidates: string[] = [];
	for (const stem of stems) {
		candidates.push(stem);
		candidates.push(stem + '.ts', stem + '.svelte', stem + '.css');
		candidates.push(stem + '/index.ts', stem + '/index.svelte', stem + '/index.css');
	}
	for (const candidate of candidates) {
		if (SOURCE_EXTENSION_RE.test(candidate) && files.has(candidate)) return candidate;
	}
	return null;
}

function parseNamedList(clause: string): string[] {
	const inner = /\{([\s\S]*?)\}/.exec(clause)?.[1];
	if (!inner) return [];
	const names: string[] = [];
	for (const raw of inner.split(',')) {
		let item = raw.trim();
		if (!item || item.startsWith('type ')) continue;
		item = item.replace(/^type\s+/, '');
		const asMatch = /^([\w$]+)\s+as\s+[\w$]+$/.exec(item);
		if (asMatch) item = asMatch[1];
		if (/^[\w$]+$/.test(item)) names.push(item);
	}
	return names;
}

function parseDefaultImport(clause: string): string | null {
	const match = /^([A-Za-z_$][\w$]*)\s*(?:,|$)/.exec(clause.trim());
	return match?.[1] ?? null;
}

function collectIcons(
	rel: string,
	text: string,
	resolve: (fromRel: string, spec: string) => string | null,
	icons: {
		lucide: Map<string, BreakdownIcon>;
		brand: Map<string, BreakdownIcon>;
		local: Map<string, BreakdownIcon>;
	}
): void {
	const scripts = extractScriptText(rel, text);
	const add = (bucket: Map<string, BreakdownIcon>, name: string, from: string) => {
		if (!name || name === '*') return;
		bucket.set(name + '::' + from, { name, from });
	};
	for (const match of scripts.matchAll(
		/\bimport\s+(type\s+)?([\w$*{},\s]+?)\s+from\s*['"]([^'"\n]+)['"]/g
	)) {
		const typeOnly = Boolean(match[1]);
		if (typeOnly) continue;
		const clause = match[2].trim();
		const module = match[3];
		if (module === '@lucide/svelte' || module.startsWith('@lucide/svelte/')) {
			if (module === '@lucide/svelte') {
				for (const name of parseNamedList(clause)) add(icons.lucide, name, module);
				const fallback = parseDefaultImport(clause);
				if (fallback) add(icons.lucide, fallback, module);
			} else {
				const fallback = parseDefaultImport(clause);
				const name = fallback ?? module.split('/').pop() ?? module;
				add(icons.lucide, name, module);
			}
			continue;
		}
		if (module === ICON_MODULE || module.startsWith(ICON_MODULE + '/')) {
			for (const name of parseNamedList(clause)) add(icons.brand, name, ICON_MODULE);
			const fallback = parseDefaultImport(clause);
			if (fallback) add(icons.brand, fallback, ICON_MODULE);
			continue;
		}
		if (module.startsWith('$lib/shared/ui/brand-icons/')) {
			const fallback = parseDefaultImport(clause);
			if (fallback) add(icons.brand, fallback, ICON_MODULE);
			continue;
		}
		const resolved = resolve(rel, module);
		if (resolved) {
			const base = path.posix.basename(resolved);
			if (
				/^[^/]+Icon\.svelte$/.test(base) &&
				!resolved.startsWith('src/lib/shared/ui/brand-icons/')
			) {
				add(icons.local, base.slice(0, -'.svelte'.length), resolved);
			}
		}
	}
	// Local icon components present in the closure even when re-exported via a barrel.
	if (rel.startsWith('src/lib/') && !rel.startsWith('src/lib/shared/ui/brand-icons/')) {
		const base = path.posix.basename(rel);
		if (/^[^/]+Icon\.svelte$/.test(base)) {
			const name = base.slice(0, -'.svelte'.length);
			icons.local.set(name + '::' + rel, { name, from: rel });
		}
	}
}

function readLayoutTokens(root: string): Map<string, string> {
	const result = new Map<string, string>();
	let css: string;
	try {
		css = fs.readFileSync(path.join(root, 'src/routes/layout.css'), 'utf8');
	} catch {
		return result;
	}
	css = css.replace(/\/\*[\s\S]*?\*\//g, '');
	for (const match of css.matchAll(/(--[A-Za-z0-9_-]+)\s*:\s*([^;{}]+);/g)) {
		const name = match[1];
		const value = match[2].replace(/\s+/g, ' ').trim();
		if (!result.has(name)) result.set(name, value.length > 160 ? value.slice(0, 160) + '…' : value);
	}
	return result;
}

function stripComments(text: string): string {
	return text.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/<!--[\s\S]*?-->/g, ' ');
}

function groupForInventory(rel: string): string {
	const parts = rel.split('/');
	if (parts[1] === 'lib') {
		const layer = parts[2] ?? '';
		const slice = parts[3] ?? '';
		if (layer === 'shared' && slice === 'ui') return 'shared/ui';
		if (layer === 'app') return 'app';
		if (['shared', 'entities', 'features', 'widgets', 'server'].includes(layer)) {
			return slice ? layer + '/' + slice : layer;
		}
		return 'lib/' + layer;
	}
	if (parts[1] === 'routes') return 'routes/' + (parts[2] ?? '');
	return parts[1] ?? 'other';
}

function groupOrder(group: string): number {
	if (group === 'app') return 0;
	if (group === 'shared/ui') return 1;
	if (group.startsWith('shared/')) return 2;
	if (group.startsWith('entities/')) return 3;
	if (group.startsWith('features/')) return 4;
	if (group.startsWith('widgets/')) return 5;
	if (group.startsWith('routes')) return 6;
	if (group.startsWith('server')) return 7;
	return 8;
}

export function buildBreakdown(
	source: string,
	routePath: string | null = null,
	root = getRepoRoot()
): BreakdownData {
	const files = new Set(listBreakdownSources(root));
	const nodes = new Map<string, BreakdownNode>();
	const adjacency = new Map<string, string[]>();
	const unresolved: { from: string; spec: string }[] = [];
	const queue: string[] = [source];
	const visited = new Set<string>();
	const tokenStats = new Map<string, { count: number; files: Set<string> }>();
	const classStats = new Map<string, number>();
	const iconState = {
		lucide: new Map<string, BreakdownIcon>(),
		brand: new Map<string, BreakdownIcon>(),
		local: new Map<string, BreakdownIcon>()
	};

	while (queue.length > 0) {
		const rel = queue.shift()!;
		if (visited.has(rel)) continue;
		visited.add(rel);
		let text: string;
		let bytes: number;
		try {
			text = fs.readFileSync(path.join(root, rel), 'utf8');
			bytes = Buffer.byteLength(text, 'utf8');
		} catch {
			continue;
		}
		const imports: string[] = [];
		const specs = extractImportSpecifiers(rel, text);
		const resolve = (fromRel: string, spec: string) => resolveImportSpecifier(fromRel, spec, files);
		for (const spec of specs) {
			const resolved = resolve(rel, spec);
			if (resolved) {
				if (!imports.includes(resolved)) {
					imports.push(resolved);
					if (!visited.has(resolved)) queue.push(resolved);
				}
			} else if ((spec.startsWith('$lib') || spec.startsWith('.')) && !/^\.\/\$types$/.test(spec)) {
				if (unresolved.length < 200) unresolved.push({ from: rel, spec });
			}
		}
		imports.sort();
		adjacency.set(rel, imports);
		nodes.set(rel, { path: rel, bytes, imports });

		const cleaned = stripComments(text);
		for (const match of cleaned.matchAll(/\bvar\(\s*(--[A-Za-z0-9_-]+)/g)) {
			const name = match[1];
			const stat = tokenStats.get(name) ?? { count: 0, files: new Set<string>() };
			stat.count += 1;
			stat.files.add(rel);
			tokenStats.set(name, stat);
		}
		for (const match of cleaned.matchAll(SEMANTIC_UTILITY_RE)) {
			const token = match[0];
			classStats.set(token, (classStats.get(token) ?? 0) + 1);
		}
		collectIcons(rel, text, resolve, iconState);
	}

	const layoutTokens = readLayoutTokens(root);
	const tokenList: BreakdownToken[] = [...tokenStats.entries()]
		.map(([name, stat]) => ({
			name,
			count: stat.count,
			files: stat.files.size,
			fromLayout: layoutTokens.has(name),
			value: layoutTokens.get(name)
		}))
		.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
	const totalRefs = tokenList.reduce((sum, token) => sum + token.count, 0);

	const classTokens = [...classStats.entries()].sort(
		(a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
	);
	const familyMap = new Map<
		string,
		{ family: string; count: number; classes: { name: string; count: number }[] }
	>();
	for (const [name, count] of classTokens) {
		const family = SEMANTIC_FAMILIES.find((candidate) => {
			const escaped = candidate;
			return new RegExp(
				'^(?:' + UTILITY_PREFIXES.join('|') + ')-' + escaped + '(?:-[a-z0-9]+)*(?:/[0-9.]+)?$'
			).test(name);
		});
		if (!family) continue;
		const entry = familyMap.get(family) ?? { family, count: 0, classes: [] };
		entry.count += count;
		entry.classes.push({ name, count });
		familyMap.set(family, entry);
	}
	const families = [...familyMap.values()].sort(
		(a, b) => b.count - a.count || a.family.localeCompare(b.family)
	);

	const inventoryMap = new Map<string, string[]>();
	for (const rel of nodes.keys()) {
		const group = groupForInventory(rel);
		const list = inventoryMap.get(group) ?? [];
		list.push(rel);
		inventoryMap.set(group, list);
	}
	const inventory = [...inventoryMap.entries()]
		.sort((a, b) => groupOrder(a[0]) - groupOrder(b[0]) || a[0].localeCompare(b[0]))
		.map(([group, list]) => ({ group, files: list.sort() }));

	const sharedUi = [...nodes.keys()].filter((rel) => rel.startsWith('src/lib/shared/ui/')).sort();

	const tree: BreakdownTreeItem[] = [];
	const expanded = new Set<string>();
	const stack = new Set<string>();
	const walk = (rel: string, depth: number) => {
		if (stack.has(rel)) {
			tree.push({ path: rel, depth, kind: 'cycle', children: 0 });
			return;
		}
		const children = adjacency.get(rel) ?? [];
		if (expanded.has(rel)) {
			tree.push({ path: rel, depth, kind: 'shared', children: children.length });
			return;
		}
		expanded.add(rel);
		stack.add(rel);
		tree.push({
			path: rel,
			depth,
			kind: children.length > 0 ? 'branch' : 'leaf',
			children: children.length
		});
		for (const child of children) walk(child, depth + 1);
		stack.delete(rel);
	};
	walk(source, 0);

	const sortedNodes = [...nodes.values()].sort((a, b) => a.path.localeCompare(b.path));
	const totalBytes = sortedNodes.reduce((sum, node) => sum + node.bytes, 0);

	return {
		source,
		routePath,
		nodes: sortedNodes,
		totalBytes,
		inventory,
		sharedUi,
		icons: {
			lucide: [...iconState.lucide.values()].sort((a, b) => a.name.localeCompare(b.name)),
			brand: [...iconState.brand.values()].sort((a, b) => a.name.localeCompare(b.name)),
			local: [...iconState.local.values()].sort((a, b) => a.name.localeCompare(b.name))
		},
		tokens: {
			used: tokenList,
			totalRefs,
			layoutCount: tokenList.filter((token) => token.fromLayout).length,
			localCount: tokenList.filter((token) => !token.fromLayout).length
		},
		families,
		tree,
		unresolved
	};
}
