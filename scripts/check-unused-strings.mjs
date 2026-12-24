#!/usr/bin/env node
/**
 * Reports leaf keys of the UI string dictionaries that no production source
 * references (COPY-42). Run directly (`node scripts/check-unused-strings.mjs`)
 * or through `src/lib/shared/constants/strings-unused.test.ts`.
 *
 * Usage is resolved over TypeScript ASTs (not plain substring search), so
 * comments, types and namespace aliases are handled. Any dynamic lookup
 * into an object (`strings.helpers.offlinePageLabels[key]`, `Object.values(...)`,
 * a spread, or aliasing the whole object) marks the whole subtree as used.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const DICTIONARIES = [
	{ rootName: 'strings', file: 'src/lib/shared/constants/strings.ts', exportName: 'strings' },
	{
		rootName: 'adminStrings',
		file: 'src/lib/shared/constants/strings-admin.ts',
		exportName: 'adminStrings'
	}
];

function collectLeaves(filePath, exportName) {
	const source = fs.readFileSync(filePath, 'utf8');
	const sf = ts.createSourceFile(filePath, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
	let rootObject = null;
	sf.forEachChild((node) => {
		if (!ts.isVariableStatement(node)) return;
		for (const decl of node.declarationList.declarations) {
			if (!ts.isIdentifier(decl.name) || decl.name.text !== exportName || !decl.initializer)
				continue;
			let init = decl.initializer;
			while (
				ts.isAsExpression(init) ||
				ts.isSatisfiesExpression(init) ||
				ts.isParenthesizedExpression(init)
			) {
				init = init.expression;
			}
			if (ts.isObjectLiteralExpression(init)) rootObject = init;
		}
	});
	if (!rootObject) throw new Error(`Cannot find ${exportName} object in ${filePath}`);
	const leaves = [];
	function walk(objectLiteral, prefix) {
		for (const prop of objectLiteral.properties) {
			if (!ts.isPropertyAssignment(prop)) continue;
			const nameNode = prop.name;
			if (!(
				ts.isIdentifier(nameNode) ||
				ts.isStringLiteral(nameNode) ||
				ts.isNumericLiteral(nameNode)
			))
				continue;
			const next = [...prefix, nameNode.text];
			let value = prop.initializer;
			while (
				ts.isAsExpression(value) ||
				ts.isSatisfiesExpression(value) ||
				ts.isParenthesizedExpression(value)
			) {
				value = value.expression;
			}
			if (ts.isObjectLiteralExpression(value)) walk(value, next);
			else leaves.push(next.join('.'));
		}
	}
	walk(rootObject, []);
	return leaves;
}

function buildTrie(leaves) {
	const root = { children: new Map(), leaf: null, descendants: [] };
	for (const leafPath of leaves) {
		let node = root;
		for (const part of leafPath.split('.')) {
			let child = node.children.get(part);
			if (!child) {
				child = { children: new Map(), leaf: null, descendants: [] };
				node.children.set(part, child);
			}
			node = child;
		}
		node.leaf = leafPath;
	}
	(function fill(node) {
		if (node.leaf) node.descendants.push(node.leaf);
		for (const child of node.children.values()) {
			fill(child);
			node.descendants.push(...child.descendants);
		}
	})(root);
	return root;
}

function listSourceFiles(rootDir) {
	const files = [];
	const walk = (dir) => {
		for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
			const full = path.join(dir, entry.name);
			if (entry.isDirectory()) {
				walk(full);
				continue;
			}
			if (!/\.(ts|svelte)$/.test(entry.name)) continue;
			if (/\.(test|db|spec)\.ts$/.test(entry.name)) continue;
			files.push(full);
		}
	};
	walk(path.join(rootDir, 'src'));
	return files;
}

export function analyzeUnusedStrings(rootDir = DEFAULT_ROOT) {
	const dictionaries = {};
	const tries = {};
	for (const dict of DICTIONARIES) {
		const leaves = collectLeaves(path.join(rootDir, dict.file), dict.exportName);
		dictionaries[dict.rootName] = leaves;
		tries[dict.rootName] = buildTrie(leaves);
	}
	const used = new Set();
	const mark = (rootName, segments) => {
		let node = tries[rootName];
		if (!node) return;
		for (const segment of segments) {
			if (segment === null) {
				for (const leaf of node.descendants) used.add(rootName + ':' + leaf);
				return;
			}
			const child = node.children.get(segment);
			if (!child) {
				// Past a leaf (`arr.length`, `fn.call`, ...): the leaf itself is used.
				if (node.leaf) used.add(rootName + ':' + node.leaf);
				return;
			}
			node = child;
		}
		if (node.leaf) used.add(rootName + ':' + node.leaf);
		else for (const leaf of node.descendants) used.add(rootName + ':' + leaf);
	};

	const isDictionaryModule = (specifier, fileDir) => {
		const clean = specifier.replace(/\.js$/, '');
		if (/constants\/strings-admin$/.test(clean)) return 'adminStrings';
		if (/constants\/strings$/.test(clean)) return 'strings';
		// Public slice barrel: the dictionary is selected by the named import.
		if (/constants$/.test(clean)) return 'barrel';
		if (clean === './strings-admin' || clean === '../strings-admin') return 'adminStrings';
		if (clean === './strings' || clean === '../strings') {
			return /constants$/.test(fileDir)
				? clean.endsWith('admin')
					? 'adminStrings'
					: 'strings'
				: null;
		}
		return null;
	};

	function analyzeScript(text, fileName) {
		let sf;
		try {
			sf = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
		} catch {
			return;
		}
		const roots = new Map();
		sf.forEachChild((node) => {
			if (!ts.isImportDeclaration(node) || !ts.isStringLiteral(node.moduleSpecifier)) return;
			const rootName = isDictionaryModule(node.moduleSpecifier.text, path.dirname(fileName));
			if (!rootName) return;
			const clause = node.importClause;
			if (!clause) return;
			if (rootName === 'barrel') {
				const bindings = clause.namedBindings;
				if (bindings && ts.isNamedImports(bindings)) {
					for (const spec of bindings.elements) {
						const imported = spec.propertyName ? spec.propertyName.text : spec.name.text;
						if (imported === 'strings' || imported === 'adminStrings')
							roots.set(spec.name.text, imported);
					}
				}
				return;
			}
			if (clause.name) roots.set(clause.name.text, rootName);
			const bindings = clause.namedBindings;
			if (!bindings) return;
			if (ts.isNamespaceImport(bindings)) roots.set(bindings.name.text, rootName);
			else if (ts.isNamedImports(bindings)) {
				for (const spec of bindings.elements) {
					const imported = spec.propertyName ? spec.propertyName.text : spec.name.text;
					if (imported === 'strings' || imported === 'adminStrings')
						roots.set(spec.name.text, imported);
				}
			}
		});
		if (roots.size === 0) return;

		const aliases = new Map();
		const aliasSet = (name, rootName, segments) => aliases.set(name, { rootName, segments });
		const chainOf = (expression) => {
			const segments = [];
			let cur = expression;
			while (true) {
				if (ts.isPropertyAccessExpression(cur)) {
					segments.unshift(cur.name.text);
					cur = cur.expression;
				} else if (ts.isElementAccessExpression(cur)) {
					const arg = cur.argumentExpression;
					segments.unshift(
						arg && (ts.isStringLiteral(arg) || ts.isNumericLiteral(arg)) ? arg.text : null
					);
					cur = cur.expression;
				} else if (ts.isNonNullExpression(cur) || ts.isParenthesizedExpression(cur)) {
					cur = cur.expression;
				} else break;
			}
			if (!ts.isIdentifier(cur)) return null;
			if (roots.has(cur.text)) return { rootName: roots.get(cur.text), segments };
			const alias = aliases.get(cur.text);
			if (alias) return { rootName: alias.rootName, segments: [...alias.segments, ...segments] };
			return null;
		};

		const collectAliases = (node) => {
			if (ts.isVariableDeclaration(node) && node.initializer) {
				let init = node.initializer;
				while (
					ts.isAsExpression(init) ||
					ts.isSatisfiesExpression(init) ||
					ts.isParenthesizedExpression(init) ||
					ts.isNonNullExpression(init)
				) {
					init = init.expression;
				}
				if (ts.isIdentifier(node.name)) {
					const chain = chainOf(init);
					if (chain && chain.segments.every((s) => s !== null))
						aliasSet(node.name.text, chain.rootName, chain.segments);
				} else if (ts.isObjectBindingPattern(node.name)) {
					const chain = chainOf(init);
					if (!chain) return;
					for (const element of node.name.elements) {
						if (element.dotDotDotToken) {
							mark(chain.rootName, [...chain.segments, null]);
							continue;
						}
						const key =
							element.propertyName && ts.isIdentifier(element.propertyName)
								? element.propertyName.text
								: ts.isIdentifier(element.name)
									? element.name.text
									: null;
						if (key === null) {
							mark(chain.rootName, [...chain.segments, null]);
							continue;
						}
						mark(chain.rootName, [...chain.segments, key]);
						if (ts.isIdentifier(element.name))
							aliasSet(element.name.text, chain.rootName, [...chain.segments, key]);
					}
				}
			}
			ts.forEachChild(node, collectAliases);
		};
		collectAliases(sf);

		const visit = (node) => {
			if (
				(ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) &&
				!(
					node.parent &&
					(ts.isPropertyAccessExpression(node.parent) || ts.isElementAccessExpression(node.parent))
				)
			) {
				const chain = chainOf(node);
				if (chain) mark(chain.rootName, chain.segments);
			}
			if (ts.isIdentifier(node) && (roots.has(node.text) || aliases.has(node.text))) {
				const parent = node.parent;
				const isName =
					(ts.isPropertyAccessExpression(parent) && parent.name === node) ||
					(ts.isPropertyAssignment(parent) && parent.name === node) ||
					(ts.isMethodDeclaration(parent) && parent.name === node) ||
					(ts.isPropertyDeclaration(parent) && parent.name === node) ||
					ts.isImportSpecifier(parent) ||
					ts.isImportClause(parent) ||
					ts.isNamespaceImport(parent) ||
					((ts.isVariableDeclaration(parent) || ts.isParameter(parent)) && parent.name === node);
				const isAccessBase =
					(ts.isPropertyAccessExpression(parent) || ts.isElementAccessExpression(parent)) &&
					parent.expression === node;
				if (!isName && !isAccessBase) {
					const alias = aliases.get(node.text);
					if (alias) mark(alias.rootName, [...alias.segments, null]);
					else mark(node.text, []);
				}
			}
			ts.forEachChild(node, visit);
		};
		visit(sf);
	}

	function analyzeMarkup(markup) {
		for (const [name, trie] of Object.entries(tries)) {
			const aliasDecl = new RegExp(
				'(?:const|let)\\s+([A-Za-z_$][\\w$]*)\\s*=\\s*' +
					name +
					'((?:\\s*\\??\\.\\s*[A-Za-z_$][\\w$]*)+)',
				'g'
			);
			const templateAliases = new Map();
			let match;
			while ((match = aliasDecl.exec(markup))) {
				templateAliases.set(
					match[1],
					match[2]
						.split('.')
						.map((s) => s.trim())
						.filter(Boolean)
				);
			}
			const chainRe = new RegExp(
				'\\b' + name + '\\b((?:\\s*\\??\\.\\s*[A-Za-z_$][\\w$]*|\\s*\\[[^\\]]*\\])*)',
				'g'
			);
			while ((match = chainRe.exec(markup))) {
				const tail = match[1] || '';
				const segments = [];
				const segRe = new RegExp('\\s*(?:\\??\\.\\s*([A-Za-z_$][\\w$]*)|\\[([^\\]]*)\\])', 'g');
				let seg;
				while ((seg = segRe.exec(tail))) {
					if (seg[1]) segments.push(seg[1]);
					else if (seg[2] !== undefined) {
						const raw = seg[2].trim();
						if (/^['"][^'"]*['"]$/.test(raw)) segments.push(raw.slice(1, -1));
						else segments.push(null);
					}
				}
				if (segments.length === 0) {
					for (const leaf of trie.descendants) used.add(name + ':' + leaf);
				} else mark(name, segments);
			}
			// A bare identifier in markup (passed to a component/function) may read anything.
			const bareRe = new RegExp('\\b' + name + '\\b(?!\\s*(?:\\??\\.|\\[))', 'g');
			if (bareRe.test(markup)) for (const leaf of trie.descendants) used.add(name + ':' + leaf);
			for (const [alias, segments] of templateAliases) {
				if (new RegExp('\\b' + alias + '\\b').test(markup)) mark(name, segments);
			}
		}
	}

	const files = listSourceFiles(rootDir);
	const dictionaryFiles = new Set(DICTIONARIES.map((dict) => path.join(rootDir, dict.file)));
	for (const file of files) {
		if (dictionaryFiles.has(file)) continue;
		const text = fs.readFileSync(file, 'utf8');
		if (file.endsWith('.svelte')) {
			const scriptRe = /<script[^>]*>([\s\S]*?)<\/script>/g;
			let match;
			while ((match = scriptRe.exec(text))) analyzeScript(match[1], file + '.ts');
			const markup = text
				.replace(/<script[^>]*>[\s\S]*?<\/script>/g, '')
				.replace(/<style[^>]*>[\s\S]*?<\/style>/g, '')
				.replace(/<!--[\s\S]*?-->/g, '');
			analyzeMarkup(markup);
		} else {
			analyzeScript(text, file);
		}
	}

	const unused = {};
	for (const dict of DICTIONARIES) {
		const rootName = dict.rootName;
		unused[rootName] = dictionaries[rootName].filter((leaf) => !used.has(rootName + ':' + leaf));
	}
	return {
		unused,
		leafCounts: Object.fromEntries(
			DICTIONARIES.map((dict) => [dict.rootName, dictionaries[dict.rootName].length])
		),
		filesScanned: files.length
	};
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
	const result = analyzeUnusedStrings();
	const unusedPublic = result.unused.strings;
	const unusedAdmin = result.unused.adminStrings;
	if (unusedPublic.length + unusedAdmin.length === 0) {
		console.log(
			`OK: ${result.leafCounts.strings} public + ${result.leafCounts.adminStrings} admin keys, all used (${result.filesScanned} files scanned).`
		);
	} else {
		if (unusedPublic.length) {
			console.error(`Unused public strings (${unusedPublic.length}):`);
			for (const key of unusedPublic) console.error('  strings.' + key);
		}
		if (unusedAdmin.length) {
			console.error(`Unused admin strings (${unusedAdmin.length}):`);
			for (const key of unusedAdmin) console.error('  adminStrings.' + key);
		}
		process.exitCode = 1;
	}
}
