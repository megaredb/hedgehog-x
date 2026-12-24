import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	CAMPAIGN_SORT_OPTIONS,
	DEFAULT_CAMPAIGN_FILTERS,
	campaignFilterUrl,
	campaignFilterValuesFromForm,
	campaignFiltersActive,
	campaignKindFilters,
	campaignReadPercent,
	formatNotificationCampaignDate,
	notificationAudienceCount,
	notificationExampleRecipientInfo,
	notificationExampleSummary,
	notificationStatCards,
	notificationsInitialTab,
	parseCampaignKindFilter,
	parseCampaignSort,
	telegramButtonGroups
} from './notifications';
import { NOTIFICATION_KINDS } from '$lib/entities/notification';
import type { TelegramButtonSettings } from '$lib/entities/notification';

const counts = { all: 148, premium: 86, lifetime: 12, none: 50 };
const users = [
	{ id: 'u1', name: 'Анна Ковалёва', email: 'anna@example.test' },
	{ id: 'u2', name: 'Илья Петров', email: 'ilya@example.test' }
];
const examples = [
	{ key: 'a', title: 'Заголовок A', body: 'Текст A' },
	{ key: 'b', title: 'Заголовок B', body: 'Текст B' }
];

const settings: TelegramButtonSettings = {
	primaryOpenEnabled: true,
	ruOpenEnabled: false,
	primaryListenEnabled: true,
	ruListenEnabled: false,
	primaryOpenText: 'Открыть',
	ruOpenText: 'Открыть RU',
	primaryListenText: 'Слушать',
	ruListenText: 'Слушать RU'
};

describe('notification admin counts and tabs', () => {
	it('keeps the six summary cards in page order', () => {
		const cards = notificationStatCards({
			users: 148,
			notifications: 4320,
			unread: 286,
			updates: 3100,
			payments: 640,
			system: 580
		});
		assert.deepEqual(
			cards.map((card) => card.label),
			['Пользователей', 'Всего уведомлений', 'Непрочитанных', 'Обновления', 'Платежи', 'Системное']
		);
		assert.deepEqual(
			cards.map((card) => card.value),
			[148, 4320, 286, 3100, 640, 580]
		);
	});

	it('opens the campaign tab only when the URL carries its params', () => {
		assert.equal(notificationsInitialTab(new URLSearchParams('')), 'send');
		assert.equal(notificationsInitialTab(new URLSearchParams('q=глава')), 'campaigns');
		assert.equal(notificationsInitialTab(new URLSearchParams('kind=payment')), 'campaigns');
		assert.equal(notificationsInitialTab(new URLSearchParams('sort=title')), 'campaigns');
		assert.equal(notificationsInitialTab(new URLSearchParams('page=2')), 'campaigns');
		assert.equal(notificationsInitialTab(new URLSearchParams('user=u1')), 'send');
	});

	it('lists every notification kind plus the all filter', () => {
		const filters = campaignKindFilters();
		assert.equal(filters[0].value, 'all');
		assert.equal(filters.length, NOTIFICATION_KINDS.length + 1);
		assert.deepEqual(
			filters.slice(1).map((filter) => filter.value),
			[...NOTIFICATION_KINDS]
		);
	});

	it('offers all seven campaign sorts', () => {
		assert.equal(CAMPAIGN_SORT_OPTIONS.length, 7);
		assert.equal(CAMPAIGN_SORT_OPTIONS[0].value, 'newest');
		assert.equal(CAMPAIGN_SORT_OPTIONS[6].value, 'title');
	});
});

describe('campaign filter state', () => {
	const page = { q: '', kind: 'all' as const, sort: 'newest' as const, page: 1 };

	it('detects active filters including a non-first page', () => {
		assert.equal(campaignFiltersActive(page), false);
		assert.equal(campaignFiltersActive({ ...page, q: 'глава' }), true);
		assert.equal(campaignFiltersActive({ ...page, kind: 'payment' }), true);
		assert.equal(campaignFiltersActive({ ...page, sort: 'title' }), true);
		assert.equal(campaignFiltersActive({ ...page, page: 2 }), true);
	});

	it('falls back on unknown kind and sort values', () => {
		assert.equal(parseCampaignKindFilter('payment'), 'payment');
		assert.equal(parseCampaignKindFilter('all'), 'all');
		assert.equal(parseCampaignKindFilter('nonsense'), 'all');
		assert.equal(parseCampaignKindFilter(null), 'all');
		assert.equal(parseCampaignSort('most_read'), 'most_read');
		assert.equal(parseCampaignSort('wrong'), 'newest');
		assert.equal(parseCampaignSort(undefined), 'newest');
	});

	it('reads and trims the filter form', () => {
		const form = new FormData();
		form.set('q', '  Северный ветер  ');
		form.set('kind', 'payment');
		form.set('sort', 'largest');
		assert.deepEqual(campaignFilterValuesFromForm(form), {
			q: 'Северный ветер',
			kind: 'payment',
			sort: 'largest'
		});
		assert.deepEqual(campaignFilterValuesFromForm(new FormData()), DEFAULT_CAMPAIGN_FILTERS);
	});

	it('applies filters to the current URL preserving unrelated params', () => {
		const current = 'https://example.test/admin/notifications?user=u1&q=old&kind=payment&page=3';
		const url = campaignFilterUrl(current, {
			q: '  глава  ',
			kind: 'system',
			sort: 'title'
		});
		assert.equal(url.pathname, '/admin/notifications');
		assert.equal(url.searchParams.get('user'), 'u1');
		assert.equal(url.searchParams.get('q'), 'глава');
		assert.equal(url.searchParams.get('kind'), 'system');
		assert.equal(url.searchParams.get('sort'), 'title');
		assert.equal(url.searchParams.get('page'), '3');
	});

	it('removes default filters from the current URL', () => {
		const current =
			'https://example.test/admin/notifications?q=old&kind=payment&sort=title&user=u1';
		const url = campaignFilterUrl(current, DEFAULT_CAMPAIGN_FILTERS);
		assert.equal(url.search, '?user=u1');
	});

	it('computes the read percentage with a zero-total guard', () => {
		assert.equal(campaignReadPercent(812, 1240), 65);
		assert.equal(campaignReadPercent(0, 0), 0);
		assert.equal(campaignReadPercent(1, 3), 33);
	});

	it('formats the campaign date in Moscow time', () => {
		assert.equal(formatNotificationCampaignDate('2026-12-24T10:00:00.000Z'), '24.12.2026, 13:00');
		assert.equal(formatNotificationCampaignDate('not-a-date'), '—');
	});
});

describe('notification audiences and examples', () => {
	it('counts the self audience as one and others from the loaded counts', () => {
		assert.equal(notificationAudienceCount('self', counts), 1);
		assert.equal(notificationAudienceCount('all', counts), 148);
		assert.equal(notificationAudienceCount('premium', counts), 86);
		assert.equal(notificationAudienceCount('lifetime', counts), 12);
		assert.equal(notificationAudienceCount('none', counts), 50);
	});

	it('describes a specific recipient or an audience', () => {
		assert.deepEqual(notificationExampleRecipientInfo('specific', 'u1', users, counts), {
			count: 1,
			label: 'Анна Ковалёва · anna@example.test'
		});
		assert.deepEqual(notificationExampleRecipientInfo('specific', '', users, counts), {
			count: 0,
			label: 'Конкретному пользователю'
		});
		// Same as the page code: any non-empty user id counts as one recipient.
		assert.deepEqual(notificationExampleRecipientInfo('specific', 'missing', users, counts), {
			count: 1,
			label: 'Конкретному пользователю'
		});
		assert.deepEqual(notificationExampleRecipientInfo('premium', '', users, counts), {
			count: 86,
			label: 'С подпиской Premium'
		});
		assert.deepEqual(notificationExampleRecipientInfo('self', '', users, counts), {
			count: 1,
			label: 'Только мне'
		});
	});

	it('builds the update example confirmation from the latest chapter', () => {
		assert.deepEqual(
			notificationExampleSummary(
				examples,
				{
					title: 'Глава 12',
					bookTitle: 'Хроники Тишины',
					volumeTitle: 'Том 2'
				},
				'update'
			),
			{ title: 'Обновления: Глава 12', body: 'Хроники Тишины · Том 2' }
		);
		assert.deepEqual(notificationExampleSummary(examples, null, 'update'), {
			title: 'Обновления',
			body: ''
		});
	});

	it('finds a ready example and falls back for an unknown key', () => {
		assert.deepEqual(notificationExampleSummary(examples, null, 'b'), {
			title: 'Заголовок B',
			body: 'Текст B'
		});
		assert.deepEqual(notificationExampleSummary(examples, null, 'nope'), {
			title: 'Пример уведомления',
			body: ''
		});
	});
});

describe('telegram button form model', () => {
	it('groups the four buttons into open and listen fieldsets', () => {
		const groups = telegramButtonGroups(settings);
		assert.deepEqual(
			groups.map((group) => group.key),
			['open', 'listen']
		);
		assert.deepEqual(
			groups.map((group) => group.legend),
			['Открыть уведомление', 'Слушать']
		);
		assert.equal(groups[0].rows.length, 2);
		assert.equal(groups[1].rows.length, 2);
	});

	it('keeps the original input names, ids and aria labels', () => {
		const [open, listen] = telegramButtonGroups(settings);
		assert.deepEqual(
			open.rows.map((row) => [row.enabledName, row.textName, row.textId, row.enabled, row.text]),
			[
				['primaryOpenEnabled', 'primaryOpenText', 'telegram-button-primary-open', true, 'Открыть'],
				['ruOpenEnabled', 'ruOpenText', 'telegram-button-ru-open', false, 'Открыть RU']
			]
		);
		assert.deepEqual(
			listen.rows.map((row) => [row.enabledName, row.textName, row.textId]),
			[
				['primaryListenEnabled', 'primaryListenText', 'telegram-button-primary-listen'],
				['ruListenEnabled', 'ruListenText', 'telegram-button-ru-listen']
			]
		);
		assert.equal(
			open.rows[0].checkboxAriaLabel,
			'Показывать кнопку «Открыть уведомление» — основное зеркало'
		);
		assert.equal(open.rows[1].textAriaLabel, 'Подпись кнопки «Открыть уведомление» — RU-зеркало');
		assert.equal(listen.rows[0].textAriaLabel, 'Подпись кнопки «Слушать» — основное зеркало');
		assert.equal(listen.rows[1].checkboxAriaLabel, 'Показывать кнопку «Слушать» — RU-зеркало');
	});
});
