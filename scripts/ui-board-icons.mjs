#!/usr/bin/env node
/**
 * Rebuild the UI board icon catalog from real imports.
 *
 * Scans src/**.ts and src/**.svelte for:
 *   - named imports from '@lucide/svelte' (local `as` aliases resolve to the original export);
 *   - default imports from '@lucide/svelte/icons/<kebab>' (resolved through the package typings);
 *   - imports from the brand-icons barrel (every local brand SVG is listed, even if unused).
 *
 * Writes src/lib/widgets/ui-board/sections/icons-parts/catalog.generated.ts.
 *
 * Usage:
 *   node scripts/ui-board-icons.mjs          # rebuild
 *   node scripts/ui-board-icons.mjs --check  # exit 1 when the generated file is stale
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import prettier from 'prettier';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DIR = path.join(ROOT, 'src');
const OUT_FILE = path.join(
	ROOT,
	'src/lib/widgets/ui-board/sections/icons-parts/catalog.generated.ts'
);
const GENERATED_PREFIX = 'src/lib/widgets/ui-board/sections/icons-parts/';
const RENDERER_FILE = 'src/lib/widgets/ui-board/sections/Icons.svelte';
const LUCIDE_DIST = path.join(ROOT, 'node_modules/@lucide/svelte/dist');
const BRAND_DIR = path.join(SRC_DIR, 'lib/shared/ui/brand-icons');
const BRAND_INDEX = path.join(BRAND_DIR, 'index.ts');
const CHECK = process.argv.includes('--check');

const toPosix = (value) => value.split(path.sep).join('/');

function listSourceFiles(dir, out = []) {
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			listSourceFiles(full, out);
			continue;
		}
		if (!/\.(ts|svelte)$/.test(entry.name)) continue;
		const rel = toPosix(path.relative(ROOT, full));
		// The generated map and its renderer must not feed themselves, otherwise removed icons never disappear.
		if (rel.startsWith(GENERATED_PREFIX) || rel === RENDERER_FILE) continue;
		out.push({ abs: full, rel });
	}
	return out;
}

function readLucidePackage() {
	const iconsIndexFile = path.join(LUCIDE_DIST, 'icons/index.d.ts');
	const aliasesIndexFile = path.join(LUCIDE_DIST, 'aliases/aliases.d.ts');
	if (!fs.existsSync(iconsIndexFile) || !fs.existsSync(aliasesIndexFile)) {
		throw new Error('@lucide/svelte не установлен — выполните pnpm install (нужны dist/*.d.ts).');
	}
	const iconsIndex = fs.readFileSync(iconsIndexFile, 'utf8');
	const aliasesIndex = fs.readFileSync(aliasesIndexFile, 'utf8');
	const moduleToExport = new Map();
	for (const match of iconsIndex.matchAll(
		/export \{ default as (\w+) \} from '\.\/([\w-]+)\.svelte'/g
	)) {
		moduleToExport.set(match[2], match[1]);
	}
	// Old kebab names such as `more-horizontal` are exported only through the aliases barrel.
	for (const match of aliasesIndex.matchAll(
		/default as (\w+) \} from '\.\.\/icons\/([\w-]+)\.js'/g
	)) {
		if (!moduleToExport.has(match[2])) moduleToExport.set(match[2], match[1]);
	}
	const exports = new Set();
	const exportSources = [iconsIndex, aliasesIndex];
	for (const name of ['prefixed', 'suffixed']) {
		const file = path.join(LUCIDE_DIST, `aliases/${name}.d.ts`);
		if (fs.existsSync(file)) exportSources.push(fs.readFileSync(file, 'utf8'));
	}
	for (const source of exportSources) {
		for (const match of source.matchAll(/default as (\w+)/g)) exports.add(match[1]);
	}
	return { moduleToExport, exports };
}

function readBrandIcons() {
	const index = fs.readFileSync(BRAND_INDEX, 'utf8');
	const exported = new Map();
	for (const match of index.matchAll(/export \{ default as (\w+) \} from '\.\/(\w+)\.svelte'/g)) {
		exported.set(match[1], match[2]);
	}
	// Internal shared SVG chrome is not a brand glyph (intentionally not exported).
	const INTERNAL_BRAND_ICONS = new Set(['BrandIcon']);
	const files = fs
		.readdirSync(BRAND_DIR)
		.filter((name) => name.endsWith('.svelte'))
		.map((name) => name.slice(0, -'.svelte'.length))
		.filter((name) => !INTERNAL_BRAND_ICONS.has(name))
		.sort();
	for (const name of files) {
		if (!exported.has(name)) {
			throw new Error(
				`brand-icons/${name}.svelte не экспортирован из brand-icons/index.ts — добавьте экспорт.`
			);
		}
	}
	for (const name of exported.keys()) {
		if (!files.includes(name)) {
			throw new Error(`brand-icons: экспорт ${name} без файла ${name}.svelte.`);
		}
	}
	return files;
}

function resolveRelative(fromRel, spec) {
	if (!spec.startsWith('.')) return null;
	return path.posix.normalize(path.posix.join(path.posix.dirname(fromRel), spec.split('?')[0]));
}

function brandBarrelTarget(fromRel, spec) {
	const raw = spec.split('?')[0];
	const target =
		raw === '$lib/shared/ui/brand-icons'
			? 'src/lib/shared/ui/brand-icons'
			: resolveRelative(fromRel, raw);
	if (!target) return false;
	return (
		target === 'src/lib/shared/ui/brand-icons' ||
		target === 'src/lib/shared/ui/brand-icons/index' ||
		target === 'src/lib/shared/ui/brand-icons/index.ts'
	);
}

function brandDirectName(fromRel, spec) {
	const raw = spec.split('?')[0];
	const target = raw.startsWith('$lib/shared/ui/brand-icons/')
		? 'src/lib/' + raw.slice(5)
		: resolveRelative(fromRel, raw);
	if (!target || !target.startsWith('src/lib/shared/ui/brand-icons/')) return null;
	if (!target.endsWith('.svelte')) return null;
	return path.posix.basename(target, '.svelte');
}

function splitNamedClause(clause, context) {
	const trimmed = clause.trim();
	if (!trimmed.startsWith('{')) {
		if (trimmed.startsWith('*')) {
			throw new Error(
				`${context}: namespace-импорт не перечисляется — импортируйте иконки по имени.`
			);
		}
		throw new Error(`${context}: неожиданный импорт без именованных спецификаторов: ${trimmed}`);
	}
	const items = [];
	for (const raw of trimmed.slice(1, trimmed.lastIndexOf('}')).split(',')) {
		let entry = raw.trim();
		if (!entry) continue;
		if (/^type\s/.test(entry)) continue;
		entry = entry.replace(/^type\s+/, '');
		const match = /^(\w+)(?:\s+as\s+(\w+))?$/.exec(entry);
		if (!match) throw new Error(`${context}: не разобран спецификатор «${entry}».`);
		items.push({ imported: match[1], alias: match[2] ?? null });
	}
	return items;
}

const LUCIDE_BARREL_RE = /import\s+(type\s+)?([\w$\s{},*]+?)\s+from\s+['"]@lucide\/svelte['"]/g;
const LUCIDE_SUBPATH_RE =
	/import\s+(type\s+)?([\w$\s{},*]+?)\s+from\s+['"]@lucide\/svelte\/icons\/([\w-]+)['"]/g;
const ANY_IMPORT_RE = /import\s+(type\s+)?([\w$\s{},*]+?)\s+from\s+['"]([^'"]+)['"]/g;

function main() {
	const { moduleToExport, exports } = readLucidePackage();
	const brandNames = readBrandIcons();
	const brandSet = new Set(brandNames);
	const files = listSourceFiles(SRC_DIR);
	const lucideStats = new Map();
	const brandCounts = new Map(brandNames.map((name) => [name, 0]));
	let importFiles = 0;
	const DYNAMIC_LUCIDE_RE = /import\s*\(\s*['"]@lucide\/svelte(?:\/icons\/[\w-]+)?['"]\s*\)/g;

	for (const { abs, rel } of files) {
		const text = fs.readFileSync(abs, 'utf8');
		const lucideInFile = new Set();
		const brandInFile = new Set();
		let match;
		if (DYNAMIC_LUCIDE_RE.test(text)) {
			throw new Error(`${rel}: динамический import() @lucide/svelte не перечисляется генератором.`);
		}

		LUCIDE_BARREL_RE.lastIndex = 0;
		while ((match = LUCIDE_BARREL_RE.exec(text))) {
			if (match[1]) continue;
			const items = splitNamedClause(match[2], rel);
			for (const { imported, alias } of items) {
				if (!exports.has(imported)) {
					throw new Error(`${rel}: «${imported}» не экспортируется из @lucide/svelte.`);
				}
				lucideInFile.add(imported);
				if (alias && alias !== imported) {
					let stat = lucideStats.get(imported);
					if (!stat) {
						stat = { files: 0, aliases: new Set() };
						lucideStats.set(imported, stat);
					}
					stat.aliases.add(alias);
				}
			}
		}

		LUCIDE_SUBPATH_RE.lastIndex = 0;
		while ((match = LUCIDE_SUBPATH_RE.exec(text))) {
			if (match[1]) continue;
			const exportName = moduleToExport.get(match[3]);
			if (!exportName) {
				throw new Error(
					`${rel}: не удалось сопоставить @lucide/svelte/icons/${match[3]} с экспортом.`
				);
			}
			if (!exports.has(exportName)) {
				throw new Error(`${rel}: «${exportName}» не экспортируется из @lucide/svelte.`);
			}
			lucideInFile.add(exportName);
		}

		// Brand usage: only imports, regardless of whether the icon is rendered.
		ANY_IMPORT_RE.lastIndex = 0;
		while ((match = ANY_IMPORT_RE.exec(text))) {
			if (match[1]) continue;
			const clause = match[2].trim();
			const spec = match[3];
			const direct = brandDirectName(rel, spec);
			// BrandIcon is internal shared SVG chrome, not a public brand glyph.
			if (direct === 'BrandIcon') continue;
			if (direct) {
				if (!brandSet.has(direct)) {
					throw new Error(`${rel}: бренд-иконка ${direct} отсутствует в brand-icons/index.ts.`);
				}
				brandInFile.add(direct);
				continue;
			}
			if (!brandBarrelTarget(rel, spec)) continue;
			if (clause.startsWith('{')) {
				for (const { imported } of splitNamedClause(clause, rel)) {
					if (brandSet.has(imported)) brandInFile.add(imported);
				}
			}
		}

		for (const name of lucideInFile) {
			let stat = lucideStats.get(name);
			if (!stat) {
				stat = { files: 0, aliases: new Set() };
				lucideStats.set(name, stat);
			}
			stat.files += 1;
		}
		for (const name of brandInFile) brandCounts.set(name, brandCounts.get(name) + 1);
		if (lucideInFile.size > 0 || brandInFile.size > 0) importFiles += 1;
	}

	const lucideNames = [...lucideStats.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
	// ESLint no-shadow-restricted-names forbids binding `Infinity` (a real Lucide icon).
	const RESERVED = new Set(['Infinity', 'NaN', 'undefined', 'eval', 'arguments']);
	const localName = (name) => (RESERVED.has(name) ? `${name}Icon` : name);
	const lucideEntries = lucideNames.map((name) => {
		const stat = lucideStats.get(name);
		const aliases = [...stat.aliases].sort();
		return `\t{ name: '${name}', Icon: ${localName(name)}, files: ${stat.files}, aliases: ${JSON.stringify(aliases)} },`;
	});
	const brandEntries = brandNames.map(
		(name) => `\t{ name: '${name}', Icon: ${name}, files: ${brandCounts.get(name)}, aliases: [] },`
	);

	const lines = [
		'// AUTO-GENERATED by scripts/ui-board-icons.mjs — do not edit by hand.',
		'// Rebuild: node scripts/ui-board-icons.mjs',
		'',
		"import type { LucideIcon } from '@lucide/svelte';",
		"import type { Component } from 'svelte';",
		'import {',
		...lucideNames.map((name) =>
			localName(name) === name ? `\t${name},` : `\t${name} as ${localName(name)},`
		),
		"} from '@lucide/svelte';",
		'import {',
		...brandNames.map((name) => `\t${name},`),
		"} from '$lib/shared/ui/brand-icons';",
		'',
		'export interface IconEntry<T> {',
		'\t/** Исходное имя экспорта модуля. */',
		'\tname: string;',
		'\tIcon: T;',
		'\t/** Сколько файлов src (.ts/.svelte) импортируют этот экспорт. */',
		'\tfiles: number;',
		'\t/** Локальные `as`-алиасы barrel-импортов Lucide. */',
		'\taliases: string[];',
		'}',
		'',
		'/** Brand SVG-компоненты принимают только size и class. */',
		'export type BrandIconComponent = Component<{ size?: number; class?: string }>;',
		'',
		'export const lucideCatalog: IconEntry<LucideIcon>[] = [',
		...lucideEntries,
		'];',
		'',
		'export const brandCatalog: IconEntry<BrandIconComponent>[] = [',
		...brandEntries,
		'];',
		'',
		'export const catalogMeta = {',
		`\tscannedFiles: ${files.length},`,
		`\timportFiles: ${importFiles},`,
		`\tlucide: ${lucideNames.length},`,
		`\tbrand: ${brandNames.length}`,
		'} as const;',
		''
	];

	return { source: lines.join('\n'), lucideNames, brandNames, files: files.length };
}

const { source, lucideNames, brandNames, files } = main();
const prettierConfig = (await prettier.resolveConfig(OUT_FILE)) ?? {};
const formatted = await prettier.format(source, { ...prettierConfig, filepath: OUT_FILE });

if (CHECK) {
	const current = fs.existsSync(OUT_FILE) ? fs.readFileSync(OUT_FILE, 'utf8') : '';
	if (current !== formatted) {
		console.error('catalog.generated.ts устарел — выполните node scripts/ui-board-icons.mjs.');
		process.exitCode = 1;
	} else {
		console.log(
			`OK: ${lucideNames.length} lucide + ${brandNames.length} brand, ${files} файлов src — каталог актуален.`
		);
	}
} else {
	fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
	fs.writeFileSync(OUT_FILE, formatted);
	console.log(
		`Обновлён ${toPosix(path.relative(ROOT, OUT_FILE))}: ${lucideNames.length} lucide + ${brandNames.length} brand = ${lucideNames.length + brandNames.length} иконок; ${files} файлов src.`
	);
}
