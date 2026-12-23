import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

// FSD-05/FSD-07: keep the runtime import graph acyclic. Type-only imports are
// erased at build time and therefore do not create runtime cycles.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const srcRoot = path.join(repoRoot, 'src');
const SOURCE_EXTENSIONS = ['.ts', '.svelte', '.js', '.mjs'];

function collectSourceFiles(dir: string): string[] {
	const result: string[] = [];
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) result.push(...collectSourceFiles(full));
		else if (SOURCE_EXTENSIONS.some((ext) => entry.name.endsWith(ext))) result.push(full);
	}
	return result;
}

function resolveSpec(fromRel: string, spec: string): string | null {
	let s = spec.split('?')[0];
	if (s.startsWith('$lib/')) s = 'src/lib/' + s.slice(5);
	else if (s === '$lib') s = 'src/lib';
	else if (s.startsWith('.')) {
		s = path.posix.normalize(path.posix.join(path.posix.dirname(fromRel), s));
	} else return null;
	const stem = s.endsWith('.js') ? s.slice(0, -3) : s;
	const candidates = [
		s,
		s + '.ts',
		s + '.svelte',
		s + '.js',
		s + '/index.ts',
		s + '/index.js',
		s + '/index.svelte',
		stem + '.ts',
		stem + '.svelte',
		stem + '/index.ts'
	];
	for (const candidate of candidates) {
		const abs = path.join(repoRoot, candidate);
		if (fs.existsSync(abs) && fs.statSync(abs).isFile()) return candidate;
	}
	return null;
}

function sourceFor(rel: string, text: string): string {
	if (!rel.endsWith('.svelte')) return text;
	let out = '';
	let last = 0;
	for (const match of text.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) {
		const start = match.index ?? 0;
		out += text.slice(last, start).replace(/[^\n]/g, ' ') + match[1];
		last = start + match[0].length;
	}
	return out + text.slice(last).replace(/[^\n]/g, ' ');
}

function extractRuntimeTargets(rel: string, text: string): string[] {
	const sf = ts.createSourceFile(
		path.join(repoRoot, rel),
		sourceFor(rel, text),
		ts.ScriptTarget.Latest,
		true,
		ts.ScriptKind.TS
	);
	const targets = new Set<string>();
	const add = (spec: string) => {
		const target = resolveSpec(rel, spec);
		if (target) targets.add(target);
	};
	const visit = (node: ts.Node) => {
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
			if (!typeOnly) add(node.moduleSpecifier.text);
		}
		if (
			ts.isExportDeclaration(node) &&
			!node.isTypeOnly &&
			node.moduleSpecifier &&
			ts.isStringLiteral(node.moduleSpecifier)
		) {
			add(node.moduleSpecifier.text);
		}
		if (
			ts.isCallExpression(node) &&
			node.expression.kind === ts.SyntaxKind.ImportKeyword &&
			node.arguments.length > 0 &&
			ts.isStringLiteral(node.arguments[0])
		) {
			add(node.arguments[0].text);
		}
		ts.forEachChild(node, visit);
	};
	visit(sf);
	return [...targets];
}

function findCycles(nodes: string[], adjacency: Map<string, string[]>): string[][] {
	let nextIndex = 0;
	const indices = new Map<string, number>();
	const lowLinks = new Map<string, number>();
	const stack: string[] = [];
	const onStack = new Set<string>();
	const components: string[][] = [];
	const connect = (node: string) => {
		indices.set(node, nextIndex);
		lowLinks.set(node, nextIndex);
		nextIndex += 1;
		stack.push(node);
		onStack.add(node);
		for (const next of adjacency.get(node) ?? []) {
			if (!indices.has(next)) {
				connect(next);
				lowLinks.set(node, Math.min(lowLinks.get(node)!, lowLinks.get(next)!));
			} else if (onStack.has(next)) {
				lowLinks.set(node, Math.min(lowLinks.get(node)!, indices.get(next)!));
			}
		}
		if (lowLinks.get(node) !== indices.get(node)) return;
		const component: string[] = [];
		while (true) {
			const member = stack.pop()!;
			onStack.delete(member);
			component.push(member);
			if (member === node) break;
		}
		const selfLoop = component.length === 1 && (adjacency.get(node) ?? []).includes(node);
		if (component.length > 1 || selfLoop) components.push(component);
	};
	for (const node of nodes) if (!indices.has(node)) connect(node);
	return components;
}

describe('runtime import graph', () => {
	it('has no import cycles in src (FSD-05)', () => {
		const files = collectSourceFiles(srcRoot)
			.map((abs) => path.relative(repoRoot, abs).split(path.sep).join('/'))
			.sort();
		assert.ok(files.includes('src/lib/features/audio-player/model/audio-store.svelte.ts'));
		assert.ok(files.includes('src/lib/shared/ui/dialog/dialog-content.svelte'));
		const adjacency = new Map<string, string[]>();
		for (const rel of files) {
			const text = fs.readFileSync(path.join(repoRoot, rel), 'utf8');
			adjacency.set(rel, extractRuntimeTargets(rel, text));
		}
		const cycles = findCycles(files, adjacency);
		const detail = cycles.map((component) => component.sort().join('\n  ')).join('\n---\n');
		assert.equal(cycles.length, 0, `Runtime import cycles found:\n  ${detail}`);
	});
});
