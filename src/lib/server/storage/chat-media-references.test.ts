import test from 'node:test';
import assert from 'node:assert/strict';
import {
	appendChatMediaAssetUsages,
	appendChatMediaReferenceUrls
} from '$lib/server/storage/chat-media-references';

test('appendChatMediaAssetUsages maps sticker and GIF URLs to asset usages', () => {
	const allowedOrigins = new Set(['https://cdn.example.com']);
	const targetKeys = new Set(['broadcasts/sticker.webp', 'broadcasts/gif.webm']);
	const usages = new Map<string, { kind: string; id: string; label: string }[]>();
	appendChatMediaAssetUsages(
		usages,
		targetKeys,
		allowedOrigins,
		[
			{
				id: 'sticker-1',
				mediaUrl: 'https://cdn.example.com/broadcasts/sticker.webp',
				emoji: '🔥',
				packTitle: 'Набор'
			},
			{ id: 'sticker-2', mediaUrl: '/uploads/other/missing.webp', packTitle: 'Другой' }
		],
		[{ id: 'gif-1', mediaUrl: '/uploads/broadcasts/gif.webm', title: 'Танец' }]
	);
	assert.deepEqual(usages.get('broadcasts/sticker.webp'), [
		{ kind: 'broadcast_sticker', id: 'sticker-1', label: 'Стикер чата: Набор 🔥' }
	]);
	assert.deepEqual(usages.get('broadcasts/gif.webm'), [
		{ kind: 'broadcast_gif', id: 'gif-1', label: 'GIF чата: Танец' }
	]);
	assert.equal(usages.has('other/missing.webp'), false);
});

test('appendChatMediaReferenceUrls keeps sticker and GIF URLs in the orphan reference set', () => {
	const urls = new Set<string>();
	appendChatMediaReferenceUrls(
		urls,
		[{ mediaUrl: ' https://cdn.example.com/broadcasts/sticker.webp ' }],
		[{ mediaUrl: '/uploads/broadcasts/gif.webm' }, { mediaUrl: '   ' }]
	);
	assert.deepEqual(
		[...urls],
		['https://cdn.example.com/broadcasts/sticker.webp', '/uploads/broadcasts/gif.webm']
	);
});
