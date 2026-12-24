#!/usr/bin/env node
/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck -- plain Node CLI; its rules are unit-tested via src/lib/fsd-boundaries.test.ts
/**
 * FSD boundary guard (FSD-01/FSD-02/FSD-07).
 *
 * Client layers: shared <- entities <- features <- widgets <- pages <- app <- routes.
 * The pages layer is either src/lib/pages/** or a page-level composition pinned in
 * scripts/fsd-pages.mjs (page shells, their tab sections and admin page UI that still live
 * under features/). Only pages may compose widgets.
 * The dev ui-board is a showcase, not a product widget: it may import any client layer.
 * Server code lives in src/lib/server and may only runtime-import shared/entities/server.
 * Type-only imports from the server schema stay allowed for client DTO typing (FSD-06
 * residual); shared/ui must never pull audio/Dexie/analytics domain modules.
 *
 * Run directly: node scripts/check-fsd-boundaries.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { isPageComponent } from './fsd-pages.mjs';

const CLIENT_LAYERS = ['shared', 'entities', 'features', 'widgets', 'pages', 'app'];
const ALLOWED = {
	shared: new Set(['shared']),
	entities: new Set(['shared', 'entities']),
	features: new Set(['shared', 'entities', 'features']),
	widgets: new Set(['shared', 'entities', 'features', 'widgets']),
	pages: new Set(['shared', 'entities', 'features', 'widgets', 'pages']),
	app: new Set(['shared', 'entities', 'features', 'widgets', 'pages', 'app']),
	server: new Set(['shared', 'entities', 'server'])
};
const SOURCE_RE = /\.(ts|svelte|js)$/;
const TEST_RE = /\.(test|db|spec)\.(ts|js)$/;

export function layerOf(rel) {
	const parts = rel.split('/');
	if (parts[0] !== 'src') return null;
	if (parts[1] === 'lib' && isPageComponent(rel)) return 'pages';
	if (parts[1] === 'lib')
		return CLIENT_LAYERS.includes(parts[2]) || parts[2] === 'server' ? parts[2] : null;
	if (parts[1] === 'routes') return 'routes';
	return null;
}

function walk(dir, out = []) {
	if (!fs.existsSync(dir)) return out;
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) walk(full, out);
		else out.push(full);
	}
	return out;
}

function toPosix(p) {
	return p.split(path.sep).join('/');
}

function sourceForSvelte(text) {
	const chars = new Array(text.length).fill(' ');
	for (const match of text.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) {
		const start = match.index + match[0].indexOf('>') + 1;
		const code = match[1];
		// Keep newlines: replacing them with spaces turns the next `//` comment into
		// a line comment that swallows every following import.
		for (let i = 0; i < code.length; i++) chars[start + i] = code[i];
	}
	return chars.join('');
}

function sourceFor(rel, text) {
	return rel.endsWith('.svelte') ? sourceForSvelte(text) : text;
}

function makeResolver(allFiles) {
	return (fromRel, spec) => {
		let s = spec.split('?')[0];
		if (s.startsWith('$lib/')) s = 'src/lib/' + s.slice(5);
		else if (s === '$lib') s = 'src/lib';
		else if (s.startsWith('.'))
			s = path.posix.normalize(path.posix.join(path.posix.dirname(fromRel), s));
		else return null;
		if (!s.startsWith('src/lib/')) return null;
		const stem = s.endsWith('.js') ? s.slice(0, -3) : s;
		const candidates = [
			s,
			s + '.ts',
			s + '.svelte',
			s + '.js',
			s + '.svelte.ts',
			s + '/index.ts',
			s + '/index.js',
			s + '/index.svelte',
			stem + '.ts',
			stem + '.svelte',
			stem + '.svelte.ts',
			stem + '/index.ts'
		];
		for (const candidate of candidates) if (allFiles.has(candidate)) return candidate;
		return null;
	};
}

/**
 * Pure rule check used by both the repo scan and the unit-test fixtures.
 * Returns null when the import is allowed, otherwise a human-readable reason.
 */
export function classifyImport(importerRel, targetRel, typeOnly = false) {
	const fromLayer = layerOf(importerRel);
	const toLayer = layerOf(targetRel);
	if (!fromLayer || !toLayer || fromLayer === toLayer) return null;
	if (fromLayer === 'routes') return null;
	// Dev-only showcase: it renders real components from every layer and is not a product widget.
	if (importerRel.startsWith('src/lib/widgets/ui-board/')) return null;
	if (fromLayer === 'pages') {
		if (toLayer === 'server') {
			return typeOnly ? null : 'pages must not runtime-import server (only type-only DTOs)';
		}
		if (ALLOWED.pages.has(toLayer)) return null;
		return `pages must not import ${toLayer}`;
	}
	if (fromLayer === 'server') {
		// Wave6: server code never pulls Svelte UI at runtime (type-only SQL/DTO names are okay).
		if (targetRel.startsWith('src/lib/shared/ui/') && !typeOnly) {
			return 'server code must not runtime-import shared/ui components';
		}
		if (!ALLOWED.server.has(toLayer)) {
			if (typeOnly) return null;
			return `server code must not runtime-import ${toLayer} (only shared/entities/server)`;
		}
		return null;
	}
	if (ALLOWED[fromLayer].has(toLayer)) {
		// FSD-02: shared/ui is generic and must stay free of the player/data domain.
		if (
			importerRel.startsWith('src/lib/shared/ui/') &&
			/\/(entities\/audio\/(html-audio|audio-|volume-audio)|entities\/analytics|features\/audio-player|features\/offline-db)/.test(
				targetRel
			)
		) {
			return 'shared/ui must not know audio/Dexie/analytics domain modules';
		}
		return null;
	}
	// FSD-06 residual: client code may name server DTO/schema types, never runtime-import the server.
	if (toLayer === 'server' && typeOnly) return null;
	return `${fromLayer} must not import ${toLayer}`;
}

export function analyzeFile(rel, text, resolve) {
	const sf = ts.createSourceFile(
		rel,
		sourceFor(rel, text),
		ts.ScriptTarget.Latest,
		true,
		ts.ScriptKind.TS
	);
	const imports = [];
	const add = (spec, node, typeOnly) => {
		const target = resolve(rel, spec);
		if (!target) return;
		imports.push({ spec, target, typeOnly });
	};
	const visit = (node) => {
		if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
			const clause = node.importClause;
			let typeOnly = clause?.isTypeOnly ?? false;
			if (
				clause &&
				!clause.name &&
				clause.namedBindings &&
				ts.isNamedImports(clause.namedBindings) &&
				clause.namedBindings.elements.length > 0 &&
				clause.namedBindings.elements.every((element) => element.isTypeOnly)
			) {
				typeOnly = true;
			}
			add(node.moduleSpecifier.text, node, typeOnly);
		}
		if (
			ts.isExportDeclaration(node) &&
			node.moduleSpecifier &&
			ts.isStringLiteral(node.moduleSpecifier)
		) {
			add(node.moduleSpecifier.text, node, node.isTypeOnly);
		}
		if (
			ts.isCallExpression(node) &&
			node.expression.kind === ts.SyntaxKind.ImportKeyword &&
			node.arguments.length > 0 &&
			ts.isStringLiteral(node.arguments[0])
		) {
			add(node.arguments[0].text, node, false);
		}
		if (
			ts.isImportTypeNode(node) &&
			ts.isLiteralTypeNode(node.argument) &&
			ts.isStringLiteral(node.argument.literal)
		) {
			add(node.argument.literal.text, node, true);
		}
		ts.forEachChild(node, visit);
	};
	visit(sf);
	return imports;
}

export function checkBoundaries(rootDir = fileURLToPath(new URL('..', import.meta.url))) {
	const libDir = path.join(rootDir, 'src/lib');
	const allLibFiles = new Set(
		walk(libDir)
			.filter((f) => SOURCE_RE.test(f))
			.map((f) => toPosix(path.relative(rootDir, f)))
	);
	const resolve = makeResolver(allLibFiles);
	const violations = [];
	const files = [...allLibFiles]
		.filter((rel) => !TEST_RE.test(rel) && !rel.endsWith('import-cycles.test.ts'))
		.sort();
	for (const rel of files) {
		const layer = layerOf(rel);
		if (!layer) continue;
		const text = fs.readFileSync(path.join(rootDir, rel), 'utf8');
		for (const imp of analyzeFile(rel, text, resolve)) {
			const reason = classifyImport(rel, imp.target, imp.typeOnly);
			if (reason) violations.push({ importer: rel, ...imp, reason });
		}
	}
	return { filesScanned: files.length, violations };
}

/** Runtime deep-import debt into slices that expose an index.ts public API. */
export function countDeepImports(rootDir = fileURLToPath(new URL('..', import.meta.url))) {
	const libDir = path.join(rootDir, 'src/lib');
	const allLibFiles = new Set(
		walk(libDir)
			.filter((f) => SOURCE_RE.test(f))
			.map((f) => toPosix(path.relative(rootDir, f)))
	);
	const resolve = makeResolver(allLibFiles);
	const hasIndex = (dirRel) =>
		['index.ts', 'index.js', 'index.svelte'].some((name) => allLibFiles.has(dirRel + '/' + name));
	const files = walk(path.join(rootDir, 'src'))
		.filter((f) => SOURCE_RE.test(f) && !TEST_RE.test(f))
		.map((f) => toPosix(path.relative(rootDir, f)));
	let runtime = 0;
	let all = 0;
	const byTarget = {};
	for (const rel of files) {
		const text = fs.readFileSync(path.join(rootDir, rel), 'utf8');
		for (const imp of analyzeFile(rel, text, resolve)) {
			if (!imp.target.startsWith('src/lib/')) continue;
			const target = imp.target;
			if (/\/index\.(ts|js|svelte)$/.test(target)) continue;
			// nearest ancestor with a public index.ts
			let dir = path.posix.dirname(target);
			let barrel = null;
			while (dir.startsWith('src/lib/')) {
				if (hasIndex(dir)) {
					barrel = dir;
					break;
				}
				dir = path.posix.dirname(dir);
			}
			if (!barrel) continue;
			if (rel.startsWith(barrel + '/')) continue; // internal to the slice
			all++;
			if (imp.typeOnly) continue;
			runtime++;
			byTarget[barrel] = (byTarget[barrel] || 0) + 1;
		}
	}
	return { runtime, all, byTarget };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
	const { filesScanned, violations } = checkBoundaries();
	const deep = countDeepImports();
	if (violations.length) {
		console.error('FSD boundary violations:');
		for (const v of violations) {
			console.error(
				`- ${v.importer} -> ${v.spec} (${v.typeOnly ? 'type-only' : 'runtime'}): ${v.reason}`
			);
		}
		process.exit(1);
	}
	console.log(`OK: ${filesScanned} production modules respect FSD boundaries.`);
	console.log(
		`Deep imports into public-API slices: ${deep.runtime} runtime, ${deep.all} including type-only.`
	);
}
