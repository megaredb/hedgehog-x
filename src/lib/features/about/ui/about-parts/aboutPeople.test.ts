import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { strings } from '$lib/shared/constants';
import type { SitePerson, SiteSocialLink } from '$lib/shared/types';
import {
	ABOUT_SECTION_HEADINGS,
	avatarForUser,
	buildAboutPeopleSections,
	isAboutSection
} from './aboutPeople';

function person(name: string, overrides: Partial<SitePerson> = {}): SitePerson {
	return {
		enabled: true,
		userId: '',
		name,
		role: 'роль',
		description: 'описание',
		links: [],
		...overrides
	};
}

function translator(id: string, overrides: Record<string, unknown> = {}) {
	return {
		id,
		enabled: true,
		name: 'Переводчик ' + id,
		role: null,
		description: null,
		links: [] as SiteSocialLink[],
		userId: null,
		...overrides
	};
}

describe('buildAboutPeopleSections', () => {
	it('keeps the default order and drops empty sections', () => {
		const sections = buildAboutPeopleSections({
			translators: [translator('t1')],
			developers: [],
			credits: [person('Олег')]
		});
		assert.deepEqual(
			sections.map((section) => section.variant),
			['translators', 'credits']
		);
	});

	it('follows a saved section order and ignores unknown entries', () => {
		const sections = buildAboutPeopleSections({
			translators: [translator('t1')],
			developers: [person('Разработчик')],
			credits: [person('Олег')],
			sectionOrder: ['credits', 'unknown' as never, 'translators', 'developers']
		});
		assert.deepEqual(
			sections.map((section) => section.variant),
			['credits', 'translators', 'developers']
		);
	});

	it('returns no sections for an explicitly empty order', () => {
		const sections = buildAboutPeopleSections({
			translators: [translator('t1')],
			sectionOrder: []
		});
		assert.equal(sections.length, 0);
	});

	it('filters disabled people and keeps an avatar only for a known user', () => {
		const avatars = {
			'user-1': { src: '/avatar-1.png', premium: true }
		};
		const sections = buildAboutPeopleSections({
			translators: [
				translator('t1', { enabled: false }),
				translator('t2', { userId: 'user-1' }),
				translator('t3', { userId: 'missing' })
			],
			developers: [person('Скрытый', { enabled: false, userId: 'user-1' })],
			avatars
		});

		const translators = sections[0].people;
		assert.deepEqual(
			translators.map((item) => item.key),
			['t2', 't3']
		);
		assert.deepEqual(translators[0].avatar, { src: '/avatar-1.png', premium: true });
		assert.equal(translators[1].avatar, null);
		assert.equal(sections.length, 1);
	});

	it('keys developers and credits by their index among enabled entries', () => {
		const sections = buildAboutPeopleSections({
			developers: [person('Скрытый', { enabled: false }), person('Анна'), person('Иван')],
			credits: [person('Олег')]
		});

		const developers = sections.find((section) => section.variant === 'developers');
		assert.deepEqual(
			developers?.people.map((item) => item.key),
			['Анна-0', 'Иван-1']
		);
		const credits = sections.find((section) => section.variant === 'credits');
		assert.deepEqual(
			credits?.people.map((item) => item.key),
			['Олег-0']
		);
	});

	it('keeps role, description and links of every person', () => {
		const links: SiteSocialLink[] = [{ enabled: true, type: 'telegram', url: 'https://t.me/x' }];
		const sections = buildAboutPeopleSections({
			translators: [
				translator('t1', {
					role: 'Перевод',
					description: 'Описание',
					links
				})
			]
		});
		const [first] = sections[0].people;
		assert.equal(first.role, 'Перевод');
		assert.equal(first.description, 'Описание');
		assert.deepEqual(first.links, links);
	});

	it('exposes headings for every variant', () => {
		assert.equal(ABOUT_SECTION_HEADINGS.translators, strings.about.translatorsHeading);
		assert.equal(ABOUT_SECTION_HEADINGS.developers, strings.about.developersHeading);
		assert.equal(ABOUT_SECTION_HEADINGS.credits, 'Благодарности');
	});
});

describe('about helpers', () => {
	it('recognises only the three about sections', () => {
		assert.equal(isAboutSection('translators'), true);
		assert.equal(isAboutSection('developer'), false);
		assert.equal(isAboutSection(null), false);
	});

	it('resolves avatars only by a non-empty user id', () => {
		const avatars = { u1: { src: null, premium: false } };
		assert.deepEqual(avatarForUser(avatars, 'u1'), { src: null, premium: false });
		assert.equal(avatarForUser(avatars, ''), null);
		assert.equal(avatarForUser(avatars, null), null);
		assert.equal(avatarForUser(avatars, 'missing'), null);
		assert.equal(avatarForUser(undefined, 'u1'), null);
	});
});
