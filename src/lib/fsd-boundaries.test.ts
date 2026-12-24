import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
	checkBoundaries,
	classifyImport,
	countDeepImports
} from '../../scripts/check-fsd-boundaries.mjs';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));

function write(rootDir: string, rel: string, content: string) {
	const full = path.join(rootDir, rel);
	fs.mkdirSync(path.dirname(full), { recursive: true });
	fs.writeFileSync(full, content);
}

describe('FSD layer boundaries (FSD-07)', () => {
	it('keeps the repository free of layer violations', () => {
		const result = checkBoundaries(repoRoot);
		assert.equal(
			result.violations.length,
			0,
			result.violations.map((v) => `${v.importer} -> ${v.spec}: ${v.reason}`).join('\n')
		);
		assert.ok(result.filesScanned > 500);
	});

	it('rejects upward imports and allows downward imports', () => {
		assert.match(
			classifyImport('src/lib/shared/lib/a.ts', 'src/lib/features/x/model.ts') ?? '',
			/must not import features/
		);
		assert.match(
			classifyImport('src/lib/features/x/model.ts', 'src/lib/widgets/w/ui.ts') ?? '',
			/must not import widgets/
		);
		assert.match(
			classifyImport('src/lib/entities/x/model.ts', 'src/lib/features/x/model.ts') ?? '',
			/must not import features/
		);
		assert.equal(classifyImport('src/lib/features/x/model.ts', 'src/lib/shared/lib/a.ts'), null);
		assert.equal(classifyImport('src/lib/widgets/w/ui.ts', 'src/lib/features/x/model.ts'), null);
		assert.equal(classifyImport('src/lib/entities/x/model.ts', 'src/lib/shared/lib/a.ts'), null);
	});

	it('forbids server runtime UI imports but permits type-only DTO imports', () => {
		assert.match(
			classifyImport('src/lib/server/x.ts', 'src/lib/shared/ui/button/button.svelte', false) ?? '',
			/server code must not runtime-import shared\/ui/
		);
		assert.match(
			classifyImport('src/lib/server/x.ts', 'src/lib/features/x/model.ts', false) ?? '',
			/server code must not runtime-import features/
		);
		assert.equal(classifyImport('src/lib/server/x.ts', 'src/lib/features/x/model.ts', true), null);
		assert.equal(classifyImport('src/lib/server/x.ts', 'src/lib/entities/x/model.ts', true), null);
		assert.equal(classifyImport('src/lib/server/x.ts', 'src/lib/entities/x/model.ts', false), null);
		assert.equal(
			classifyImport('src/lib/features/x/model.ts', 'src/lib/server/db/schema.ts', true),
			null
		);
		assert.match(
			classifyImport('src/lib/features/x/model.ts', 'src/lib/server/db/schema.ts', false) ?? '',
			/must not import server/
		);
	});

	it('lets only page-level compositions import widgets', () => {
		assert.equal(
			classifyImport(
				'src/lib/features/volume/ui/BookVolumePage.svelte',
				'src/lib/widgets/volume-header/index.ts'
			),
			null
		);
		assert.equal(
			classifyImport(
				'src/lib/features/admin/ui/content/R2FilePicker.svelte',
				'src/lib/widgets/media-library-browser/index.ts'
			),
			null
		);
		assert.match(
			classifyImport(
				'src/lib/features/admin/ui/media/media-parts/MediaLibraryGrid.svelte',
				'src/lib/widgets/media-library-browser/index.ts'
			) ?? '',
			/must not import widgets/
		);
		assert.match(
			classifyImport(
				'src/lib/features/services/x.ts',
				'src/lib/features/volume/ui/BookVolumePage.svelte'
			) ?? '',
			/must not import pages/
		);
		assert.match(
			classifyImport(
				'src/lib/widgets/header/AppNavigation.svelte',
				'src/lib/features/admin/ui/content/R2FilePicker.svelte'
			) ?? '',
			/must not import pages/
		);
		assert.match(
			classifyImport(
				'src/lib/features/volume/ui/BookVolumePage.svelte',
				'src/lib/server/book-volume-page.ts',
				false
			) ?? '',
			/pages must not runtime-import server/
		);
		assert.equal(
			classifyImport(
				'src/lib/features/volume/ui/BookVolumePage.svelte',
				'src/lib/server/book-volume-page.ts',
				true
			),
			null
		);
		assert.equal(
			classifyImport(
				'src/lib/widgets/ui-board/sections/Broadcast.svelte',
				'src/lib/features/admin/ui/content/R2FilePicker.svelte'
			),
			null
		);
	});

	it('fails on a synthetic violation and counts deep imports', () => {
		const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hedgehog-fsd-'));
		try {
			write(rootDir, 'src/lib/shared/lib/a.ts', 'export const a = 1;\n');
			write(rootDir, 'src/lib/features/x/model.ts', "export { a } from '$lib/shared/lib/a';\n");
			write(rootDir, 'src/lib/features/x/index.ts', "export * from './model';\n");
			write(
				rootDir,
				'src/lib/widgets/w/ui.ts',
				"import { a } from '$lib/features/x/model';\nexport { a };\n"
			);
			write(
				rootDir,
				'src/lib/shared/ui/bad.svelte',
				'<script lang="ts">import { a } from \'$lib/features/x/model\';</script>\n{a}\n'
			);
			write(rootDir, 'src/lib/server/s.ts', "import '$lib/shared/ui/bad.svelte';\n");
			const result = checkBoundaries(rootDir);
			assert.ok(
				result.violations.some((v) => v.importer === 'src/lib/shared/ui/bad.svelte'),
				'expected shared/ui -> features violation'
			);
			assert.ok(
				result.violations.some((v) => v.importer === 'src/lib/server/s.ts'),
				'expected server -> shared/ui runtime violation'
			);
			const deep = countDeepImports(rootDir);
			// widgets and the invalid shared/ui import both bypass the features/x barrel.
			assert.equal(deep.runtime, 2);
		} finally {
			fs.rmSync(rootDir, { recursive: true, force: true });
		}
	});

	it('keeps the repository free of deep imports into barrel slices (FSD-04)', () => {
		const deep = countDeepImports(repoRoot);
		assert.equal(deep.runtime, 0, JSON.stringify(deep.byTarget));
		assert.equal(deep.all, 0, JSON.stringify(deep.byTarget));
	});

	it('sees Svelte imports that follow a line comment', () => {
		const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hedgehog-fsd-svelte-'));
		try {
			write(rootDir, 'src/lib/shared/lib/a.ts', 'export const a = 1;\n');
			write(rootDir, 'src/lib/features/x/model.ts', 'export const model = 1;\n');
			write(rootDir, 'src/lib/features/x/index.ts', "export * from './model';\n");
			write(
				rootDir,
				'src/lib/widgets/w/W.svelte',
				'<script lang="ts">\n\t// import order comment\n\timport { model } from \'$lib/features/x/model\';\n\tvoid model;\n</script>\n'
			);
			const deep = countDeepImports(rootDir);
			assert.equal(deep.runtime, 1);
		} finally {
			fs.rmSync(rootDir, { recursive: true, force: true });
		}
	});
});
