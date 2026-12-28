import type { NavItem } from './navigation-types';

export interface NavEntry {
	id: string;
	/** Unique instance key, so the same item can be pushed more than once. */
	key: number;
}

export interface MobileLayerView {
	/** Stable layer identity, survives replace transitions inside the layer. */
	key: number;
	entries: NavEntry[];
	id: string;
	contentKey: number;
	canGoBack: boolean;
	disableSwipeClose: boolean;
	isRootLayer: boolean;
}

export type NavItemsById = ReadonlyMap<string, NavItem>;

/**
 * A 'replace' transition extends the current layer, while 'stack' starts a new
 * iOS-like layer. The grouping is derived from the item config, never from a
 * global switch.
 */
export function buildMobileLayers(
	history: readonly NavEntry[],
	byId: NavItemsById
): MobileLayerView[] {
	const layers: Array<{ key: number; entries: NavEntry[]; id: string; contentKey: number }> = [];
	for (const entry of history) {
		const item = byId.get(entry.id);
		if (item?.mobile?.presentation === 'stack' || layers.length === 0) {
			layers.push({ key: entry.key, entries: [entry], id: entry.id, contentKey: entry.key });
		} else {
			const layer = layers[layers.length - 1];
			layer.entries.push(entry);
			layer.id = entry.id;
			layer.contentKey = entry.key;
		}
	}
	return layers.map((layer, index) => {
		const top = layer.entries[layer.entries.length - 1];
		const item = byId.get(top.id);
		return {
			key: layer.key,
			entries: layer.entries,
			id: layer.id,
			contentKey: layer.contentKey,
			canGoBack: layer.entries.length > 1,
			disableSwipeClose: item?.mobile?.disableSwipeClose ?? false,
			isRootLayer: index === 0
		};
	});
}

/** Root items become desktop tabs; every other desktop presentation is handled by its own level. */
export function rootTabItems(items: readonly NavItem[]): NavItem[] {
	return items.filter((item) => item.desktop?.presentation === 'tab' || item.isRoot);
}

export function findRootId(items: readonly NavItem[], preferred?: string): string | undefined {
	if (preferred && items.some((item) => item.id === preferred)) return preferred;
	return (rootTabItems(items)[0] ?? items[0])?.id;
}
