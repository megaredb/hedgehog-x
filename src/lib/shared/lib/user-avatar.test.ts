import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveUserAvatarSrc, userAvatarInitial } from '$lib/shared/lib/user-avatar';

test('resolveUserAvatarSrc prefers the custom avatar', () => {
	assert.equal(
		resolveUserAvatarSrc({
			customAvatar: ' https://cdn.example.com/custom.webp ',
			image: 'https://cdn.example.com/login.webp',
			telegramAvatar: 'https://cdn.example.com/telegram.webp',
			discordAvatar: 'https://cdn.example.com/discord.webp'
		}),
		'https://cdn.example.com/custom.webp'
	);
});

test('resolveUserAvatarSrc falls back to image and provider avatars', () => {
	assert.equal(
		resolveUserAvatarSrc({
			customAvatar: '   ',
			image: 'https://cdn.example.com/login.webp',
			telegramAvatar: 'https://cdn.example.com/telegram.webp'
		}),
		'https://cdn.example.com/login.webp'
	);
	assert.equal(
		resolveUserAvatarSrc({
			image: null,
			telegramAvatar: 'https://cdn.example.com/telegram.webp',
			discordAvatar: 'https://cdn.example.com/discord.webp'
		}),
		'https://cdn.example.com/telegram.webp'
	);
	assert.equal(
		resolveUserAvatarSrc({
			telegramAvatar: '',
			discordAvatar: 'https://cdn.example.com/discord.webp'
		}),
		'https://cdn.example.com/discord.webp'
	);
	assert.equal(resolveUserAvatarSrc({ image: '   ' }), null);
	assert.equal(resolveUserAvatarSrc(null), null);
});

test('userAvatarInitial is Unicode-safe and has a fallback', () => {
	assert.equal(userAvatarInitial('  алиса'), 'А');
	assert.equal(userAvatarInitial('😀 smile'), '😀');
	assert.equal(userAvatarInitial('   '), '?');
	assert.equal(userAvatarInitial(null), '?');
});
