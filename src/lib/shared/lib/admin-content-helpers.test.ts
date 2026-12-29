import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	buildTelegramAnnouncement,
	collectUniqueMediaUrls,
	filterUnreferencedUrls
} from '$lib/shared/lib/admin-content-helpers';

describe('content-helpers', () => {
	it('deduplicates and trims candidate media URLs', () => {
		const urls = collectUniqueMediaUrls([
			' https://cdn.example.com/a.mp3 ',
			null,
			'',
			undefined,
			'https://cdn.example.com/a.mp3',
			'https://cdn.example.com/b.webp'
		]);
		assert.deepEqual(urls, ['https://cdn.example.com/a.mp3', 'https://cdn.example.com/b.webp']);
	});

	it('filters out URLs still referenced by other entities', () => {
		const candidates = [
			'https://cdn.example.com/shared.mp3',
			'https://cdn.example.com/orphan.mp3',
			'https://cdn.example.com/orphan.webp',
			'https://cdn.example.com/orphan.mp3'
		];
		const referenced = ['https://cdn.example.com/shared.mp3', null, ''];
		assert.deepEqual(filterUnreferencedUrls(candidates, referenced), [
			'https://cdn.example.com/orphan.mp3',
			'https://cdn.example.com/orphan.webp'
		]);
	});

	it('builds a clean Telegram announcement with duration and URL', () => {
		const post = buildTelegramAnnouncement({
			bookTitle: 'Повелитель',
			volumeLabel: 'Том 1',
			volumeTitle: 'Король-нежить',
			chapterNumber: 3,
			chapterTitle: 'Битва у деревни Карне',
			durationSeconds: 3725,
			chapterUrl: 'https://hedgehog-inc.one/books/overlord/vol1?chapter=ch3'
		});
		assert.match(post, /Повелитель · Том 1 — Король-нежить/);
		assert.match(post, /Глава 3 — Битва у деревни Карне/);
		assert.match(post, /Длительность: 1:02:05/);
		assert.match(post, /https:\/\/hedgehog-inc\.one\/books\/overlord\/vol1\?chapter=ch3/);
	});

	it('avoids repeating volume label when volume title matches displayLabel', () => {
		const post = buildTelegramAnnouncement({
			bookTitle: 'Повелитель',
			volumeLabel: 'Спешл',
			volumeTitle: 'Спешл',
			chapterNumber: 1,
			chapterTitle: 'Пролог'
		});
		assert.match(post, /Повелитель · Спешл\n/);
		assert.ok(!post.includes('Спешл — Спешл'));
	});

	it('does not repeat the chapter number when the title already starts with Глава N', () => {
		const post = buildTelegramAnnouncement({
			bookTitle: 'Повелитель',
			chapterNumber: 11,
			chapterTitle: 'Глава 11: Поддержка'
		});
		assert.match(post, /Новая глава: Глава 11 — Поддержка/);
		assert.ok(!post.includes('Глава 11 — Глава 11'));
	});
});
