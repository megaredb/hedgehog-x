export const SETTINGS_SECTIONS = [
	{
		id: 'audio',
		label: 'Аудио и плеер',
		description: 'Перемотка, скорость и поведение плеера'
	},
	{
		id: 'network',
		label: 'Сеть и зеркала',
		description: 'Домены, зеркала и активный хост'
	},
	{
		id: 'storage',
		label: 'Хранилище и офлайн',
		description: 'Кэш, загрузки и автономный режим'
	},
	{
		id: 'sync',
		label: 'Синхронизация',
		description: 'Очередь изменений и синхронизация'
	},
	{
		id: 'notifications',
		label: 'Уведомления',
		description: 'Push-уведомления, тихая доставка и категории событий'
	},
	{
		id: 'appearance',
		label: 'Оформление',
		description: 'Снежинки и сезонная атмосфера'
	}
] as const;

export type SettingsSection = (typeof SETTINGS_SECTIONS)[number]['id'];

export function isSettingsSection(value: string | null | undefined): value is SettingsSection {
	return Boolean(value && SETTINGS_SECTIONS.some((section) => section.id === value));
}

export function getSettingsSectionMeta(section: SettingsSection) {
	return SETTINGS_SECTIONS.find((item) => item.id === section) ?? SETTINGS_SECTIONS[0];
}

/** Query section wins, then hash, then the default audio section. */
export function resolveSettingsSection(url: Pick<URL, 'searchParams' | 'hash'>): SettingsSection {
	const query = url.searchParams.get('section');
	if (isSettingsSection(query)) return query;
	const hash = url.hash.replace(/^#/, '');
	if (isSettingsSection(hash)) return hash;
	return 'audio';
}

export function settingsSectionQuery(section: SettingsSection): string {
	return section === 'audio' ? '' : '?section=' + section;
}

const RADIO_NAV_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);

/** Roving-tabindex navigation for a radio group; null means the key is not handled. */
export function rovingRadioIndex(key: string, currentIndex: number, count: number): number | null {
	if (count <= 0 || currentIndex < 0 || !RADIO_NAV_KEYS.has(key)) return null;
	if (key === 'Home') return 0;
	if (key === 'End') return count - 1;
	const current = currentIndex % count;
	const delta = key === 'ArrowUp' || key === 'ArrowLeft' ? -1 : 1;
	return (current + delta + count) % count;
}
