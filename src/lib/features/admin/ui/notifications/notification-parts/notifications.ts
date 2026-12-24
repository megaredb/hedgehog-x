/** Pure helpers and shared types of the admin notifications page parts. */
import {
	NOTIFICATION_KINDS,
	isNotificationKind,
	notificationAudienceLabel,
	notificationKindLabel,
	type NotificationAudience,
	type NotificationKind,
	type TelegramButtonSettings
} from '$lib/entities/notification';
import { formatLocalDateTime } from '$lib/shared/lib/utils';
import type {
	NotificationAudienceCounts,
	NotificationCampaignPage,
	NotificationCampaignSort,
	NotificationUserOption
} from '$lib/server/notifications';

export type AdminNotificationsTab = 'send' | 'examples' | 'buttons' | 'campaigns';

export interface NotificationAdminCounts {
	users: number;
	notifications: number;
	unread: number;
	updates: number;
	payments: number;
	system: number;
}

export interface NotificationStatCard {
	label: string;
	value: number;
}

/** Summary cards of the page header, in the order they are rendered. */
export function notificationStatCards(counts: NotificationAdminCounts): NotificationStatCard[] {
	return [
		{ label: 'Пользователей', value: counts.users },
		{ label: 'Всего уведомлений', value: counts.notifications },
		{ label: 'Непрочитанных', value: counts.unread },
		{ label: 'Обновления', value: counts.updates },
		{ label: 'Платежи', value: counts.payments },
		{ label: 'Системное', value: counts.system }
	];
}

/** The campaign tab opens when the URL carries any of its filter/page params. */
export function notificationsInitialTab(params: URLSearchParams): AdminNotificationsTab {
	return params.has('q') || params.has('kind') || params.has('sort') || params.has('page')
		? 'campaigns'
		: 'send';
}

export interface CampaignSortOption {
	value: NotificationCampaignSort;
	label: string;
}

export const CAMPAIGN_SORT_OPTIONS: readonly CampaignSortOption[] = [
	{ value: 'newest', label: 'Сначала новые' },
	{ value: 'oldest', label: 'Сначала старые' },
	{ value: 'most_read', label: 'Больше прочитанных' },
	{ value: 'least_read', label: 'Меньше прочитанных' },
	{ value: 'largest', label: 'Большие рассылки' },
	{ value: 'smallest', label: 'Маленькие рассылки' },
	{ value: 'title', label: 'По заголовку' }
];

export interface CampaignKindFilter {
	value: NotificationKind | 'all';
	label: string;
}

export function campaignKindFilters(): CampaignKindFilter[] {
	return [
		{ value: 'all', label: 'Все виды' },
		...NOTIFICATION_KINDS.map((kind) => ({ value: kind, label: notificationKindLabel(kind) }))
	];
}

export interface CampaignFilterValues {
	q: string;
	kind: NotificationKind | 'all';
	sort: NotificationCampaignSort;
}

export const DEFAULT_CAMPAIGN_FILTERS: CampaignFilterValues = {
	q: '',
	kind: 'all',
	sort: 'newest'
};

export function campaignFiltersActive(
	campaigns: Pick<NotificationCampaignPage, 'q' | 'kind' | 'sort' | 'page'>
): boolean {
	return Boolean(
		campaigns.q || campaigns.kind !== 'all' || campaigns.sort !== 'newest' || campaigns.page > 1
	);
}

export function parseCampaignKindFilter(value: unknown): NotificationKind | 'all' {
	if (value === 'all' || isNotificationKind(value)) return value;
	return 'all';
}

export function parseCampaignSort(value: unknown): NotificationCampaignSort {
	if (typeof value === 'string' && CAMPAIGN_SORT_OPTIONS.some((option) => option.value === value)) {
		return value as NotificationCampaignSort;
	}
	return 'newest';
}

export function campaignFilterValuesFromForm(form: FormData): CampaignFilterValues {
	return {
		q: String(form.get('q') ?? '').trim(),
		kind: parseCampaignKindFilter(form.get('kind')),
		sort: parseCampaignSort(form.get('sort'))
	};
}

/**
 * Applies the campaign filters to the current URL, keeping unrelated params such as
 * `user`. The page param is added by the caller via the shared pagination helper.
 */
export function campaignFilterUrl(currentUrl: string | URL, values: CampaignFilterValues): URL {
	const url = new URL(currentUrl.toString());
	const q = values.q.trim();
	if (q) url.searchParams.set('q', q);
	else url.searchParams.delete('q');
	if (values.kind !== 'all') url.searchParams.set('kind', values.kind);
	else url.searchParams.delete('kind');
	if (values.sort !== 'newest') url.searchParams.set('sort', values.sort);
	else url.searchParams.delete('sort');
	return url;
}

export function campaignReadPercent(read: number, total: number): number {
	return total > 0 ? Math.round((read / total) * 100) : 0;
}

export function formatNotificationCampaignDate(value: string | Date): string {
	return formatLocalDateTime(value, { timeZone: 'Europe/Moscow' });
}

export function notificationAudienceCount(
	audience: NotificationAudience,
	counts: NotificationAudienceCounts
): number {
	if (audience === 'self') return 1;
	return counts[audience];
}

export interface NotificationRecipientInfo {
	count: number;
	label: string;
}

/** Who will receive an example notification: a concrete user or an audience. */
export function notificationExampleRecipientInfo(
	target: NotificationAudience | 'specific',
	userId: string,
	users: readonly NotificationUserOption[],
	counts: NotificationAudienceCounts
): NotificationRecipientInfo {
	if (target === 'specific') {
		const selected = users.find((option) => option.id === userId);
		return {
			count: userId ? 1 : 0,
			label: selected ? selected.name + ' · ' + selected.email : 'Конкретному пользователю'
		};
	}
	return {
		count: notificationAudienceCount(target, counts),
		label: notificationAudienceLabel(target)
	};
}

export interface NotificationExampleSummary {
	title: string;
	body: string;
}

/** Title and body shown in the confirmation modal for a given example key. */
export function notificationExampleSummary(
	examples: readonly { key: string; title: string; body: string }[],
	latestChapter: { title: string; bookTitle: string; volumeTitle: string } | null,
	key: string
): NotificationExampleSummary {
	if (key === 'update') {
		if (!latestChapter) return { title: 'Обновления', body: '' };
		return {
			title: 'Обновления: ' + latestChapter.title,
			body: latestChapter.bookTitle + ' · ' + latestChapter.volumeTitle
		};
	}
	const example = examples.find((item) => item.key === key);
	return {
		title: example?.title ?? 'Пример уведомления',
		body: example?.body ?? ''
	};
}

export interface TelegramButtonRowModel {
	label: string;
	enabledName: keyof TelegramButtonSettings;
	textName: keyof TelegramButtonSettings;
	textId: string;
	enabled: boolean;
	text: string;
	checkboxAriaLabel: string;
	textAriaLabel: string;
}

export interface TelegramButtonGroupModel {
	key: 'open' | 'listen';
	legend: string;
	hint: string;
	rows: TelegramButtonRowModel[];
}

/** The four Telegram button switches grouped into the two fieldsets of the form. */
export function telegramButtonGroups(settings: TelegramButtonSettings): TelegramButtonGroupModel[] {
	return [
		{
			key: 'open',
			legend: 'Открыть уведомление',
			hint: 'Всегда ведёт на /notifications.',
			rows: [
				{
					label: 'Основное зеркало',
					enabledName: 'primaryOpenEnabled',
					textName: 'primaryOpenText',
					textId: 'telegram-button-primary-open',
					enabled: settings.primaryOpenEnabled,
					text: settings.primaryOpenText,
					checkboxAriaLabel: 'Показывать кнопку «Открыть уведомление» — основное зеркало',
					textAriaLabel: 'Подпись кнопки «Открыть уведомление» — основное зеркало'
				},
				{
					label: 'RU-зеркало',
					enabledName: 'ruOpenEnabled',
					textName: 'ruOpenText',
					textId: 'telegram-button-ru-open',
					enabled: settings.ruOpenEnabled,
					text: settings.ruOpenText,
					checkboxAriaLabel: 'Показывать кнопку «Открыть уведомление» — RU-зеркало',
					textAriaLabel: 'Подпись кнопки «Открыть уведомление» — RU-зеркало'
				}
			]
		},
		{
			key: 'listen',
			legend: 'Слушать',
			hint: 'Только у уведомления о новой главе.',
			rows: [
				{
					label: 'Основное зеркало',
					enabledName: 'primaryListenEnabled',
					textName: 'primaryListenText',
					textId: 'telegram-button-primary-listen',
					enabled: settings.primaryListenEnabled,
					text: settings.primaryListenText,
					checkboxAriaLabel: 'Показывать кнопку «Слушать» — основное зеркало',
					textAriaLabel: 'Подпись кнопки «Слушать» — основное зеркало'
				},
				{
					label: 'RU-зеркало',
					enabledName: 'ruListenEnabled',
					textName: 'ruListenText',
					textId: 'telegram-button-ru-listen',
					enabled: settings.ruListenEnabled,
					text: settings.ruListenText,
					checkboxAriaLabel: 'Показывать кнопку «Слушать» — RU-зеркало',
					textAriaLabel: 'Подпись кнопки «Слушать» — RU-зеркало'
				}
			]
		}
	];
}
