import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	MAX_BROADCAST_ITEMS,
	buildInitialBroadcastPlaylist,
	parseBroadcastPlaylist,
	resolveBroadcastPlaylist,
	serializeBroadcastPlaylist,
	type BroadcastPlaylistRow,
	type PlaylistLibraryBook
} from '$lib/entities/broadcast/playlist';

const library: PlaylistLibraryBook[] = [
	{
		title: 'Повелитель',
		volumes: [
			{
				title: 'Король-нежить',
				chapters: [
					{
						id: 'ch-1',
						title: 'Пробуждение',
						chapterNumber: 1,
						durationSeconds: 1200,
						versions: [
							{
								versionId: 'alt',
								title: 'Альтернативная озвучка',
								label: 'Альт',
								durationSeconds: 1100
							}
						]
					},
					{
						id: 'ch-2',
						title: 'Тень',
						chapterNumber: 2,
						durationSeconds: 600,
						versions: []
					}
				]
			}
		]
	}
];

describe('parseBroadcastPlaylist', () => {
	it('parses ordered items and normalizes ids', () => {
		const result = parseBroadcastPlaylist(
			JSON.stringify([
				{ chapterId: ' ch-2 ', versionId: '' },
				{ chapterId: 'ch-1', versionId: 'alt' },
				{ chapterId: 'ch-1' }
			])
		);
		assert.deepEqual(result, {
			ok: true,
			items: [
				{ chapterId: 'ch-2', versionId: 'default' },
				{ chapterId: 'ch-1', versionId: 'alt' },
				{ chapterId: 'ch-1', versionId: 'default' }
			]
		});
	});

	it('falls back to the legacy chapterId/versionId pair', () => {
		assert.deepEqual(parseBroadcastPlaylist(null, { chapterId: 'ch-1', versionId: 'alt' }), {
			ok: true,
			items: [{ chapterId: 'ch-1', versionId: 'alt' }]
		});
		assert.deepEqual(parseBroadcastPlaylist('', { chapterId: 'ch-2' }), {
			ok: true,
			items: [{ chapterId: 'ch-2', versionId: 'default' }]
		});
		assert.deepEqual(parseBroadcastPlaylist('[]', { chapterId: 'ch-2', versionId: '' }), {
			ok: true,
			items: [{ chapterId: 'ch-2', versionId: 'default' }]
		});
	});

	it('prefers items over the legacy fallback', () => {
		const result = parseBroadcastPlaylist(
			JSON.stringify([{ chapterId: 'ch-2', versionId: 'default' }]),
			{ chapterId: 'ch-1', versionId: 'alt' }
		);
		assert.deepEqual(result, {
			ok: true,
			items: [{ chapterId: 'ch-2', versionId: 'default' }]
		});
	});

	it('returns empty when neither items nor chapterId are present', () => {
		assert.deepEqual(parseBroadcastPlaylist(''), { ok: false, error: 'empty' });
		assert.deepEqual(parseBroadcastPlaylist(null, { chapterId: '  ' }), {
			ok: false,
			error: 'empty'
		});
		assert.deepEqual(parseBroadcastPlaylist('[]'), { ok: false, error: 'empty' });
	});

	it('rejects malformed payloads', () => {
		assert.deepEqual(parseBroadcastPlaylist('{'), { ok: false, error: 'invalid' });
		assert.deepEqual(parseBroadcastPlaylist('{}'), { ok: false, error: 'invalid' });
		assert.deepEqual(parseBroadcastPlaylist('null'), { ok: false, error: 'invalid' });
		assert.deepEqual(parseBroadcastPlaylist('[null]'), { ok: false, error: 'invalid' });
		assert.deepEqual(parseBroadcastPlaylist('[{"chapterId":""}]'), { ok: false, error: 'invalid' });
		assert.deepEqual(parseBroadcastPlaylist('[{"chapterId":42}]'), { ok: false, error: 'invalid' });
		assert.deepEqual(parseBroadcastPlaylist('[{"chapterId":"ch-1","versionId":5}]'), {
			ok: false,
			error: 'invalid'
		});
		assert.deepEqual(parseBroadcastPlaylist('[{"chapterId":"' + 'x'.repeat(129) + '"}]'), {
			ok: false,
			error: 'invalid'
		});
		assert.deepEqual(
			parseBroadcastPlaylist('[{"chapterId":"ch-1","versionId":"' + 'v'.repeat(65) + '"}]'),
			{ ok: false, error: 'invalid' }
		);
	});

	it('rejects non-array and non-string non-array payloads', () => {
		assert.deepEqual(parseBroadcastPlaylist(123), { ok: false, error: 'invalid' });
		assert.deepEqual(parseBroadcastPlaylist(new File(['x'], 'items.json')), {
			ok: false,
			error: 'invalid'
		});
	});

	it('enforces the item limit and the raw payload size limit', () => {
		const maxItems = Array.from({ length: MAX_BROADCAST_ITEMS }, (_, index) => ({
			chapterId: `ch-${index}`,
			versionId: 'default'
		}));
		const parsedMax = parseBroadcastPlaylist(JSON.stringify(maxItems));
		assert.equal(parsedMax.ok, true);
		if (parsedMax.ok) assert.equal(parsedMax.items.length, MAX_BROADCAST_ITEMS);
		assert.deepEqual(
			parseBroadcastPlaylist(
				JSON.stringify([...maxItems, { chapterId: 'one-too-many', versionId: 'default' }])
			),
			{ ok: false, error: 'too_many' }
		);
		assert.deepEqual(parseBroadcastPlaylist(' '.repeat(64 * 1024 + 1)), {
			ok: false,
			error: 'too_large'
		});
	});
});

describe('serializeBroadcastPlaylist', () => {
	it('keeps order and emits only contract fields', () => {
		const rows: BroadcastPlaylistRow[] = [
			{ key: 'a', chapterId: 'ch-2', versionId: 'default', fallback: { title: 'ignored' } },
			{ key: 'b', chapterId: 'ch-1', versionId: 'alt' }
		];
		assert.equal(
			serializeBroadcastPlaylist(rows),
			JSON.stringify([
				{ chapterId: 'ch-2', versionId: 'default' },
				{ chapterId: 'ch-1', versionId: 'alt' }
			])
		);
		assert.deepEqual(parseBroadcastPlaylist(serializeBroadcastPlaylist(rows)), {
			ok: true,
			items: [
				{ chapterId: 'ch-2', versionId: 'default' },
				{ chapterId: 'ch-1', versionId: 'alt' }
			]
		});
	});
});

describe('resolveBroadcastPlaylist', () => {
	it('resolves chapter and version metadata in order', () => {
		const resolved = resolveBroadcastPlaylist(library, [
			{ key: 'a', chapterId: 'ch-1', versionId: 'default' },
			{ key: 'b', chapterId: 'ch-1', versionId: 'alt' },
			{ key: 'c', chapterId: 'ch-2', versionId: 'default' }
		]);
		assert.equal(resolved.length, 3);
		assert.deepEqual(
			resolved.map((row) => ({
				key: row.key,
				available: row.available,
				title: row.title,
				bookTitle: row.bookTitle,
				volumeTitle: row.volumeTitle,
				versionLabel: row.versionLabel,
				durationSeconds: row.durationSeconds
			})),
			[
				{
					key: 'a',
					available: true,
					title: 'Пробуждение',
					bookTitle: 'Повелитель',
					volumeTitle: 'Король-нежить',
					versionLabel: null,
					durationSeconds: 1200
				},
				{
					key: 'b',
					available: true,
					title: 'Пробуждение',
					bookTitle: 'Повелитель',
					volumeTitle: 'Король-нежить',
					versionLabel: 'Альт',
					durationSeconds: 1100
				},
				{
					key: 'c',
					available: true,
					title: 'Тень',
					bookTitle: 'Повелитель',
					volumeTitle: 'Король-нежить',
					versionLabel: null,
					durationSeconds: 600
				}
			]
		);
	});

	it('marks missing versions and unpublished chapters as unavailable', () => {
		const resolved = resolveBroadcastPlaylist(library, [
			{ key: 'missing-version', chapterId: 'ch-2', versionId: 'alt' },
			{
				key: 'missing-chapter',
				chapterId: 'gone',
				versionId: 'default',
				fallback: {
					title: 'Удалённая глава',
					chapterNumber: 7,
					bookTitle: 'Книга',
					volumeTitle: 'Том',
					durationSeconds: 300
				}
			},
			{ key: 'bare', chapterId: 'gone-2', versionId: 'alt' }
		]);
		assert.equal(resolved[0].available, false);
		assert.equal(resolved[0].durationSeconds, 0);
		assert.equal(resolved[0].versionLabel, 'alt');
		assert.equal(resolved[1].available, false);
		assert.equal(resolved[1].title, 'Удалённая глава');
		assert.equal(resolved[1].bookTitle, 'Книга');
		assert.equal(resolved[1].durationSeconds, 300);
		assert.equal(resolved[2].available, false);
		assert.equal(resolved[2].title, '');
		assert.equal(resolved[2].versionLabel, 'alt');
	});
});

describe('buildInitialBroadcastPlaylist', () => {
	it('prefers stored items and keeps their snapshot fallback', () => {
		const rows = buildInitialBroadcastPlaylist({
			chapterId: 'legacy-chapter',
			versionId: 'alt',
			items: [
				{
					id: 'item-1',
					chapterId: 'ch-1',
					versionId: 'default',
					title: 'Пробуждение',
					chapterNumber: 1,
					volumeTitle: 'Король-нежить',
					bookTitle: 'Повелитель',
					durationSeconds: 1200
				},
				{ id: null, chapterId: 'ch-2', versionId: 'default' }
			]
		});
		assert.deepEqual(
			rows.map((row) => ({ key: row.key, chapterId: row.chapterId, versionId: row.versionId })),
			[
				{ key: 'item-1', chapterId: 'ch-1', versionId: 'default' },
				{ key: 'fallback-1', chapterId: 'ch-2', versionId: 'default' }
			]
		);
		assert.deepEqual(rows[0].fallback, {
			title: 'Пробуждение',
			chapterNumber: 1,
			volumeTitle: 'Король-нежить',
			bookTitle: 'Повелитель',
			durationSeconds: 1200
		});
		assert.equal(rows[1].fallback, undefined);
	});

	it('falls back to the legacy single chapter when there are no items', () => {
		assert.deepEqual(
			buildInitialBroadcastPlaylist({ chapterId: 'ch-1', versionId: 'alt', items: [] }),
			[{ key: 'legacy-0', chapterId: 'ch-1', versionId: 'alt' }]
		);
		assert.deepEqual(buildInitialBroadcastPlaylist({ chapterId: 'ch-1', versionId: '' }), [
			{ key: 'legacy-0', chapterId: 'ch-1', versionId: 'default' }
		]);
		assert.deepEqual(buildInitialBroadcastPlaylist(null), []);
		assert.deepEqual(buildInitialBroadcastPlaylist({ chapterId: null }), []);
	});
});
