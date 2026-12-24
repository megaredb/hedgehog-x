export type BoardLayer = 'app' | 'shared' | 'entities' | 'features' | 'widgets' | 'pages';

export const boardLayerLabels: Record<BoardLayer, string> = {
	app: 'app',
	shared: 'shared',
	entities: 'entities',
	features: 'features',
	widgets: 'widgets',
	pages: 'pages'
};

/**
 * FSD layer of every board section. New sections fall back to the section id
 * prefix so the boundary/relations layer never depends on a hardcoded list.
 */
const SECTION_LAYERS: Record<string, BoardLayer> = {
	'level-refactor': 'app',
	'level-tokens': 'shared',
	'level-shared-ui': 'shared',
	'level-entities': 'entities',
	'level-features': 'features',
	'level-feature-compositions': 'features',
	'level-widgets': 'widgets',
	'level-chrome': 'app',
	'level-modals': 'widgets',
	'level-inventory': 'app',
	'level-pages': 'pages',
	'level-mobile': 'pages',
	'level-broadcast': 'features',
	'level-broadcast-chat': 'features',
	'level-player-parts': 'widgets',
	'level-dnd': 'features',
	'level-icons': 'shared',
	'level-breakpoints': 'shared'
};

export function boardSectionLayer(id: string): BoardLayer {
	const known = SECTION_LAYERS[id];
	if (known) return known;
	if (id.includes('feature')) return 'features';
	if (id.includes('widget')) return 'widgets';
	if (id.includes('page') || id.includes('mobile')) return 'pages';
	if (id.includes('entity') || id.includes('entit')) return 'entities';
	if (id.includes('shared') || id.includes('token') || id.includes('icon')) return 'shared';
	return 'app';
}

/**
 * Board order used by the visibility panel and the relations overlay. Kept as
 * plain strings (no import of deferred-sections) to avoid a module cycle:
 * BoardSection → board-layers → deferred-sections → sections → BoardSection.
 */
export const boardSectionOrder: string[] = [
	'level-refactor',
	'level-tokens',
	'level-shared-ui',
	'level-entities',
	'level-features',
	'level-feature-compositions',
	'level-widgets',
	'level-chrome',
	'level-modals',
	'level-inventory',
	'level-pages',
	'level-mobile',
	'level-broadcast',
	'level-broadcast-chat',
	'level-player-parts',
	'level-dnd',
	'level-icons',
	'level-breakpoints'
];

export function boardSectionRank(id: string): number {
	const index = boardSectionOrder.indexOf(id);
	return index === -1 ? boardSectionOrder.length + 1 : index;
}

/** Section groups used by the camera presets and the relations overlay. */
export interface BoardCameraGroup {
	id: 'all' | 'assembled' | 'atoms' | 'links';
	label: string;
	title: string;
	sectionIds: string[] | 'all';
	enableLinks?: boolean;
}

export const boardCameraGroups: BoardCameraGroup[] = [
	{
		id: 'all',
		label: 'Вся доска',
		title: 'Показать всю доску целиком (без принудительной загрузки всех разделов)',
		sectionIds: 'all'
	},
	{
		id: 'assembled',
		label: 'Собранный',
		title: 'Собранные экраны: chrome, modals, pages, mobile и feature-композиции',
		sectionIds: [
			'level-feature-compositions',
			'level-chrome',
			'level-modals',
			'level-pages',
			'level-mobile'
		]
	},
	{
		id: 'atoms',
		label: 'Атомы/Главы',
		title: 'Базовые главы: статус, токены, shared/ui, entities, features и справочники',
		sectionIds: [
			'level-refactor',
			'level-tokens',
			'level-shared-ui',
			'level-entities',
			'level-features',
			'level-icons',
			'level-breakpoints'
		]
	},
	{
		id: 'links',
		label: 'Связи',
		title: 'Включить слой связей и показать уровни от shared/ui до chrome',
		sectionIds: [
			'level-tokens',
			'level-shared-ui',
			'level-entities',
			'level-features',
			'level-feature-compositions',
			'level-chrome',
			'level-player-parts'
		],
		enableLinks: true
	}
];
