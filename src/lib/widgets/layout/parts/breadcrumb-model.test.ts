import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildBreadcrumbs, buildBreadcrumbTrail, pathnameSegments } from './breadcrumb-model';

describe('breadcrumb pathname model', () => {
	it('returns no crumbs for the root pathname', () => {
		assert.deepEqual(pathnameSegments('/'), []);
		assert.deepEqual(buildBreadcrumbs('/'), []);
	});

	it('translates known route segments and builds cumulative links', () => {
		assert.deepEqual(buildBreadcrumbs('/books'), [
			{ segment: 'books', title: 'Книги', href: '/books', isLast: true }
		]);
		assert.deepEqual(buildBreadcrumbs('/admin/users', {}, { canViewAdmin: true }), [
			{ segment: 'admin', title: 'Панель управления', href: '/admin', isLast: false },
			{ segment: 'users', title: 'Пользователи', href: '/admin/users', isLast: true }
		]);
	});

	it('does not expose the admin panel label to guests or non-admin users', () => {
		assert.equal(buildBreadcrumbs('/admin')[0].title, 'Раздел');
		assert.equal(buildBreadcrumbs('/admin/users', {}, { canViewAdmin: false })[0].title, 'Раздел');
		assert.equal(
			buildBreadcrumbs('/admin/users', {}, { canViewAdmin: true })[0].title,
			'Панель управления'
		);
	});

	it('prefers the live book/volume titles and falls back to page data', () => {
		const live = buildBreadcrumbs('/books/book-1/volume-2', {
			bookTitle: 'Живое название',
			volumeTitle: 'Живой том',
			pageBookTitle: 'Из страницы',
			pageVolumeTitle: 'Том страницы'
		});
		assert.equal(live[1].title, 'Живое название');
		assert.equal(live[2].title, 'Живой том');
		assert.equal(live[2].href, '/books/book-1/volume-2');

		const pageFallback = buildBreadcrumbs('/books/book-1/volume-2', {
			pageBookTitle: 'Из страницы',
			pageVolumeTitle: 'Том страницы'
		});
		assert.equal(pageFallback[1].title, 'Из страницы');
		assert.equal(pageFallback[2].title, 'Том страницы');

		const bare = buildBreadcrumbs('/books/book-1/volume-2');
		assert.equal(bare[1].title, 'Книга');
		assert.equal(bare[2].title, 'Том');
	});

	it('never exposes a raw shared bookmark id or unknown segment', () => {
		const shared = buildBreadcrumbs('/bookmarks/secret-link-id');
		assert.equal(shared[1].title, 'Закладка');
		const unknown = buildBreadcrumbs('/some-raw-id');
		assert.equal(unknown[0].title, 'Раздел');
	});

	it('labels new and detail broadcast pages', () => {
		const fresh = buildBreadcrumbs('/broadcasts/new');
		assert.equal(fresh[0].title, 'Трансляции');
		assert.equal(fresh[1].title, 'Новая трансляция');
		assert.equal(fresh[1].href, '/broadcasts/new');

		const detail = buildBreadcrumbs('/broadcasts/live-1', { broadcastTitle: 'Вечерний эфир' });
		assert.equal(detail[1].title, 'Вечерний эфир');
		assert.equal(detail[1].href, '/broadcasts/live-1');
		assert.equal(buildBreadcrumbs('/broadcasts/live-1')[1].title, 'Трансляция');
	});
});

describe('breadcrumb trail collapsing', () => {
	const make = (count: number) =>
		Array.from({ length: count }, (_, i) => ({
			segment: String(i),
			title: String(i),
			href: '/' + i,
			isLast: i === count - 1
		}));

	it('keeps at most three crumbs without an ellipsis', () => {
		for (const count of [0, 1, 2, 3]) {
			const trail = buildBreadcrumbTrail(make(count));
			assert.equal(trail.length, count);
			assert.ok(trail.every((item) => item.kind === 'crumb'));
		}
	});

	it('collapses the middle of longer trails after the first crumb', () => {
		const four = buildBreadcrumbTrail(make(4));
		assert.deepEqual(
			four.map((item) => (item.kind === 'ellipsis' ? '…' : item.crumb.segment)),
			['0', '…', '2', '3']
		);
		const six = buildBreadcrumbTrail(make(6));
		assert.deepEqual(
			six.map((item) => (item.kind === 'ellipsis' ? '…' : item.crumb.segment)),
			['0', '…', '4', '5']
		);
	});
});
