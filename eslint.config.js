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
	}
);
