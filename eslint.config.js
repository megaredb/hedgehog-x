import prettier from 'eslint-config-prettier';
import fs from 'node:fs';
import path from 'node:path';
import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import { defineConfig, includeIgnoreFile } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';
import { ADMIN_UI_FEATURE_EXCEPTIONS, PAGE_COMPONENTS } from './scripts/fsd-pages.mjs';

const PAGES_FILES = [
	'src/lib/pages/**/*.{ts,svelte}',
	'src/lib/features/admin/ui/**/*.{ts,svelte}',
	...PAGE_COMPONENTS
];
const PAGES_IGNORES = ADMIN_UI_FEATURE_EXCEPTIONS.map((exception) =>
	/\.(?:ts|svelte)$/.test(exception) ? exception : exception + '/**'
);

const gitignorePath = path.resolve(import.meta.dirname, '.gitignore');

const BARREL_INDEX_RE = /^index\.(?:ts|js|svelte)$/;
const TEST_FILE_RE = /\.(test|db|spec)\.(ts|js)$/;

function collectBarrelDirs() {
	const dirs = [];
	const walkDir = (dir) => {
		let entries;
		try {
			entries = fs.readdirSync(dir, { withFileTypes: true });
		} catch {
			return;
		}
		if (entries.some((entry) => entry.isFile() && BARREL_INDEX_RE.test(entry.name))) {
			dirs.push(dir.split(path.sep).join('/'));
		}
		for (const entry of entries) if (entry.isDirectory()) walkDir(path.join(dir, entry.name));
	};
	walkDir(path.join(import.meta.dirname, 'src/lib'));
	// Deepest barrel wins when slices are nested (e.g. shared/ui/button inside shared/ui).
	return dirs.sort((a, b) => b.length - a.length);
}
const barrelDirs = collectBarrelDirs();

/** FSD-04: forbid importing an internal module of a slice that exposes an index.ts barrel. */
const fsdPlugin = {
	rules: {
		'no-deep-imports': {
			meta: {
				type: 'problem',
				docs: { description: 'Import slice internals through the public index barrel (FSD-04).' },
				schema: [],
				messages: {
					deep: "FSD-04: import through the public API '{{api}}' instead of the internal path '{{spec}}'."
				}
			},
			create(context) {
				const filename = context.filename.split(path.sep).join('/');
				if (!filename.includes('/src/') || TEST_FILE_RE.test(filename)) return {};

				const check = (node, spec) => {
					let target;
					if (spec.startsWith('$lib/'))
						target = path.join(import.meta.dirname, 'src/lib', spec.slice(5));
					else if (spec === '$lib') target = path.join(import.meta.dirname, 'src/lib');
					else if (spec.startsWith('.'))
						target = path.resolve(path.dirname(context.filename), spec.split('?')[0]);
					else return;
					target = target.split(path.sep).join('/');
					const barrel = barrelDirs.find((dir) => target === dir || target.startsWith(dir + '/'));
					if (!barrel) return;
					if (filename.startsWith(barrel + '/')) return; // internal to the slice
					if (target === barrel || BARREL_INDEX_RE.test(path.posix.basename(target))) return;
					context.report({
						node,
						messageId: 'deep',
						data: { spec, api: '$lib/' + barrel.slice((import.meta.dirname + '/src/lib/').length) }
					});
				};

				return {
					ImportDeclaration(node) {
						if (node.source?.type === 'Literal' && typeof node.source.value === 'string')
							check(node.source, node.source.value);
					},
					ExportNamedDeclaration(node) {
						if (node.source?.type === 'Literal' && typeof node.source.value === 'string')
							check(node.source, node.source.value);
					},
					ExportAllDeclaration(node) {
						if (node.source?.type === 'Literal' && typeof node.source.value === 'string')
							check(node.source, node.source.value);
					},
					ImportExpression(node) {
						if (node.source?.type === 'Literal' && typeof node.source.value === 'string')
							check(node.source, node.source.value);
					},
					TSImportType(node) {
						if (
							node.argument?.type === 'TSLiteralType' &&
							node.argument.literal?.type === 'Literal' &&
							typeof node.argument.literal.value === 'string'
						)
							check(node.argument, node.argument.literal.value);
					}
				};
			}
		}
	}
};

export default defineConfig(
	includeIgnoreFile(gitignorePath),
	js.configs.recommended,
	ts.configs.recommended,
	svelte.configs.recommended,
	prettier,
	svelte.configs.prettier,
	{
		languageOptions: { globals: { ...globals.es2025 } },
		rules: {
			// typescript-eslint strongly recommend that you do not use the no-undef lint rule on TypeScript projects.
			// see: https://typescript-eslint.io/troubleshooting/faqs/eslint/#i-get-errors-from-the-no-undef-rule-about-global-variables-not-being-defined-even-though-there-are-no-typescript-errors
			'no-undef': 'off',
			// AGENTS.md #16: never use browser dialogs; use ConfirmModal instead.
			'no-restricted-globals': [
				'error',
				{ name: 'alert', message: 'Use ConfirmModal or adminToast instead of alert().' },
				{ name: 'confirm', message: 'Use ConfirmModal instead of confirm().' },
				{ name: 'prompt', message: 'Use a modal component instead of prompt().' }
			]
		}
	},
	{
		files: [
			'server.js',
			'*.config.{js,ts,mjs}',
			'scripts/**/*.{js,ts,mjs}',
			'e2e/**/*.ts',
			'src/lib/server/**/*.ts',
			'src/**/*.server.ts',
			'src/**/+server.ts',
			'src/**/*.test.ts',
			'src/**/*.db.ts'
		],
		languageOptions: { globals: { ...globals.node } }
	},
	{
		files: [
			'**/*.svelte',
			'**/*.svelte.ts',
			'**/*.svelte.js',
			'src/lib/client/**/*.ts',
			'src/lib/actions/**/*.ts',
			'src/lib/html-audio.ts',
			'src/hooks.client.ts'
		],
		languageOptions: { globals: { ...globals.browser } }
	},
	{
		files: ['src/service-worker.ts'],
		languageOptions: { globals: { ...globals.serviceworker } }
	},
	{
		files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
		languageOptions: {
			parserOptions: {
				// Type-aware rules are not enabled; projectService made full-tree lint
				// prohibitively slow for the Svelte component count.
				extraFileExtensions: ['.svelte'],
				parser: ts.parser
			}
		}
	},
	{
		files: ['src/**/*.svelte'],
		ignores: ['src/lib/shared/ui/**'],
		rules: {
			'svelte/button-has-type': 'error'
		}
	},
	{
		// FSD-05: UI preference producers must not import the sync services that
		// apply remote preferences back into them. Publish patches through
		// $lib/shared/lib/preferencesBridge and request book refresh through
		// $lib/shared/lib/bookDetailsBridge so the module graph stays acyclic.
		files: [
			'src/lib/features/theme/theme.svelte.ts',
			'src/lib/features/audio-player/model/audio-store.svelte.ts'
		],
		rules: {
			'no-restricted-imports': [
				'error',
				{
					patterns: [
						{
							group: [
								'$lib/features/services/preferencesSync',
								'$lib/features/services/preferencesSync.*',
								'**/preferencesSync',
								'**/preferencesSync.*'
							],
							message:
								'FSD-05: publish preference patches via $lib/shared/lib/preferencesBridge instead of importing preferencesSync.'
						},
						{
							group: [
								'$lib/features/services/syncService',
								'$lib/features/services/syncService.*',
								'**/syncService',
								'**/syncService.*'
							],
							message:
								'FSD-05: request book sync via $lib/shared/lib/bookDetailsBridge instead of importing syncService.'
						},
						{
							group: ['$lib/widgets/**', '$lib/app/**'],
							message: 'FSD-07: features cannot import upper layers (widgets/app).'
						},
						{
							group: ['$lib/server/**'],
							allowTypeImports: true,
							message:
								'FSD-06: features may only type-import server DTOs, never runtime-import server code.'
						}
					]
				}
			],
			'no-restricted-syntax': [
				'error',
				{
					selector: 'ImportExpression[source.value=/preferencesSync|syncService/]',
					message:
						'FSD-05: dynamic import of preferencesSync/syncService from a UI store restores an import cycle; use the shared bridges.'
				}
			]
		}
	},
	{
		// FSD-05: dialog-content must import primitives directly. Importing the
		// dialog barrel restores the dialog-content ↔ dialog/index cycle.
		files: ['src/lib/shared/ui/dialog/dialog-content.svelte'],
		rules: {
			'no-restricted-imports': [
				'error',
				{
					patterns: [
						{
							group: [
								'$lib/entities/**',
								'$lib/features/**',
								'$lib/widgets/**',
								'$lib/app/**',
								'$lib/server/**'
							],
							message: 'FSD-07: shared is the lowest layer and must not know domain/upper layers.'
						},
						{
							group: [
								'./index',
								'./index.*',
								'$lib/shared/ui/dialog/index.*',
								'**/ui/dialog/index',
								'**/ui/dialog/index.*'
							],
							message:
								'FSD-05: import dialog primitives directly (e.g. ./dialog-overlay.svelte) instead of the dialog index barrel.'
						}
					],
					paths: [
						{
							name: '$lib/shared/ui/dialog',
							message:
								'FSD-05: import dialog primitives directly instead of the dialog index barrel.'
						},
						{
							name: '$lib/shared/ui/dialog/index',
							message:
								'FSD-05: import dialog primitives directly instead of the dialog index barrel.'
						}
					]
				}
			],
			'no-restricted-syntax': [
				'error',
				{
					selector:
						'ImportExpression[source.value=/ui\\/dialog(\\/index)?$|^\\.\\/index(\\.js)?$/]',
					message:
						'FSD-05: do not dynamically import the dialog barrel from dialog-content; import primitives directly.'
				}
			]
		}
	},
	{
		// FSD-06: server modules must never import UI components/features at runtime.
		// DTOs live in $lib/shared/types and pure helpers in $lib/shared; type-only
		// imports are still allowed so server code may name a DTO, never pull Svelte in.
		files: ['src/lib/server/**/*.ts', 'src/**/*.server.ts', 'src/**/+server.ts'],
		rules: {
			'no-restricted-imports': [
				'error',
				{
					patterns: [
						{
							group: ['$lib/components', '$lib/components/**', '**/components/**'],
							allowTypeImports: true,
							message:
								'FSD-06: server code must not import UI components at runtime; move the DTO to $lib/shared/types or the helper to $lib/shared.'
						},
						{
							group: ['$lib/shared/ui', '$lib/shared/ui/**'],
							allowTypeImports: true,
							message:
								'FSD-06: server code must not runtime-import shared/ui components; keep DTOs/pure helpers in shared/lib or shared/types.'
						},
						{
							group: ['$lib/features/**', '$lib/widgets/**', '$lib/app/**'],
							allowTypeImports: true,
							message:
								'FSD-07: server code may only runtime-import shared, entities or server modules.'
						}
					]
				}
			],
			'no-restricted-syntax': [
				'error',
				{
					selector:
						'ImportExpression[source.value=/(^|\\/)(components|shared\\/ui|widgets|app|features)\\//]',
					message:
						'FSD-06: server code must not dynamically import UI/feature modules; move shared logic to $lib/shared.'
				}
			]
		}
	},
	{
		// FSD-07: client layer direction
		// (shared <- entities <- features <- widgets <- pages <- app <- routes).
		// Relative imports are additionally checked by scripts/check-fsd-boundaries.mjs + its unit test.
		files: ['src/lib/shared/**/*.{ts,svelte}'],
		ignores: ['src/lib/shared/ui/dialog/dialog-content.svelte'],
		rules: {
			'no-restricted-imports': [
				'error',
				{
					patterns: [
						{
							group: [
								'$lib/entities/**',
								'$lib/features/**',
								'$lib/widgets/**',
								'$lib/app/**',
								'$lib/server/**'
							],
							message: 'FSD-07: shared is the lowest layer and must not know domain/upper layers.'
						}
					]
				}
			]
		}
	},
	{
		files: ['src/lib/entities/**/*.{ts,svelte}'],
		rules: {
			'no-restricted-imports': [
				'error',
				{
					patterns: [
						{
							group: ['$lib/features/**', '$lib/widgets/**', '$lib/app/**'],
							message: 'FSD-07: entities may only import shared/entities.'
						},
						{
							group: ['$lib/server/**'],
							allowTypeImports: true,
							message: 'FSD-06: entities may only type-import server DTOs.'
						}
					]
				}
			]
		}
	},
	{
		files: ['src/lib/features/**/*.{ts,svelte}'],
		ignores: [
			'src/lib/features/theme/theme.svelte.ts',
			'src/lib/features/audio-player/model/audio-store.svelte.ts'
		],
		rules: {
			'no-restricted-imports': [
				'error',
				{
					patterns: [
						{
							group: ['$lib/widgets/**', '$lib/app/**'],
							message: 'FSD-07: features may only import shared/entities/features.'
						},
						{
							group: ['$lib/server/**'],
							allowTypeImports: true,
							message: 'FSD-06: features may only type-import server DTOs.'
						}
					]
				}
			]
		}
	},
	{
		// FSD-07: pages are the only layer allowed to compose widgets. Page shells still
		// living next to their feature codes are pinned in scripts/fsd-pages.mjs; admin page
		// UI is page-level by default except the feature modules listed there.
		files: PAGES_FILES,
		ignores: PAGES_IGNORES,
		rules: {
			'no-restricted-imports': [
				'error',
				{
					patterns: [
						{
							group: ['$lib/app/**'],
							message: 'FSD-07: pages may only import shared/entities/features/widgets/pages.'
						},
						{
							group: ['$lib/server/**'],
							allowTypeImports: true,
							message: 'FSD-06: pages may only type-import server DTOs.'
						}
					]
				}
			]
		}
	},
	{
		files: ['src/lib/widgets/**/*.{ts,svelte}'],
		rules: {
			'no-restricted-imports': [
				'error',
				{
					patterns: [
						{
							group: ['$lib/app/**'],
							message: 'FSD-07: widgets may only import shared/entities/features/widgets.'
						},
						{
							group: ['$lib/server/**'],
							allowTypeImports: true,
							message: 'FSD-06: widgets may only type-import server DTOs.'
						}
					]
				}
			]
		}
	},
	{
		files: ['src/lib/app/**/*.{ts,svelte}'],
		rules: {
			'no-restricted-imports': [
				'error',
				{
					patterns: [
						{
							group: ['$lib/server/**'],
							allowTypeImports: true,
							message: 'FSD-06: app may only type-import server DTOs.'
						}
					]
				}
			]
		}
	},
	{
		// FSD-04: imports from another slice must go through its public index barrel.
		files: ['src/**/*.{ts,svelte,js}'],
		plugins: { fsd: fsdPlugin },
		rules: { 'fsd/no-deep-imports': 'error' }
	}
);
