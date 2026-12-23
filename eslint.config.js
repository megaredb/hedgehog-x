import prettier from 'eslint-config-prettier';
import path from 'node:path';
import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import { defineConfig, includeIgnoreFile } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';

const gitignorePath = path.resolve(import.meta.dirname, '.gitignore');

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
		ignores: ['src/lib/components/ui/**'],
		rules: {
			'svelte/button-has-type': 'error'
		}
	},
	{
		// FSD-05: UI preference producers must not import the sync services that
		// apply remote preferences back into them. Publish patches through
		// $lib/shared/preferencesBridge and request book refresh through
		// $lib/shared/bookDetailsBridge so the module graph stays acyclic.
		files: ['src/lib/theme.svelte.ts', 'src/lib/audio-store.svelte.ts'],
		rules: {
			'no-restricted-imports': [
				'error',
				{
					patterns: [
						{
							group: [
								'$lib/client/services/preferencesSync',
								'$lib/client/services/preferencesSync.*',
								'**/preferencesSync',
								'**/preferencesSync.*'
							],
							message:
								'FSD-05: publish preference patches via $lib/shared/preferencesBridge instead of importing preferencesSync.'
						},
						{
							group: [
								'$lib/client/services/syncService',
								'$lib/client/services/syncService.*',
								'**/syncService',
								'**/syncService.*'
							],
							message:
								'FSD-05: request book sync via $lib/shared/bookDetailsBridge instead of importing syncService.'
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
		files: ['src/lib/components/ui/dialog/dialog-content.svelte'],
		rules: {
			'no-restricted-imports': [
				'error',
				{
					patterns: [
						{
							group: [
								'./index',
								'./index.*',
								'$lib/components/ui/dialog',
								'$lib/components/ui/dialog/index',
								'$lib/components/ui/dialog/index.*',
								'**/ui/dialog/index',
								'**/ui/dialog/index.*'
							],
							message:
								'FSD-05: import dialog primitives directly (e.g. ./dialog-overlay.svelte) instead of the dialog index barrel.'
						}
					]
				}
			],
			'no-restricted-syntax': [
				'error',
				{
					selector:
						'ImportExpression[source.value=/components\\/ui\\/dialog(\\/index)?$|^\\.\\/index(\\.js)?$/]',
					message:
						'FSD-05: do not dynamically import the dialog barrel from dialog-content; import primitives directly.'
				}
			]
		}
	},
	{
		// FSD-06: server modules must never import UI components at runtime. DTOs
		// live in $lib/types and pure helpers in $lib/shared; type-only imports are
		// still allowed so server code may name a shared DTO, never pull Svelte in.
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
								'FSD-06: server code must not import UI components at runtime; move the DTO to $lib/types or the helper to $lib/shared.'
						}
					]
				}
			],
			'no-restricted-syntax': [
				'error',
				{
					selector: 'ImportExpression[source.value=/(^|\\/)components\\//]',
					message:
						'FSD-06: server code must not dynamically import UI components; move shared logic to $lib/shared.'
				}
			]
		}
	}
);
