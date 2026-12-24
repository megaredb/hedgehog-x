// Lazy section mounting for the dev board: only the visible section subtree is
// hydrated. Heights are the measured layout sizes so jump/intersection geometry
// does not collapse before a section mounts.
export const boardSectionState = $state<{
	active: Record<string, boolean>;
	loaded: Record<string, boolean>;
	version: number;
	loadedVersion: number;
	searching: boolean;
}>({
	active: {},
	loaded: {},
	version: 0,
	loadedVersion: 0,
	searching: false
});

export const boardSectionMinHeights: Record<string, number> = {
	'level-tokens': 2848,
	'level-shared-ui': 4718,
	'level-entities': 3832,
	'level-features': 3335,
	'level-feature-compositions': 2400,
	'level-chrome': 906,
	'level-modals': 6505,
	'level-inventory': 2680,
	'level-pages': 29772,
	'level-mobile': 7415,
	'level-broadcast': 10251,
	'level-broadcast-chat': 8573,
	'level-player-parts': 1916,
	'level-dnd': 4873,
	'level-icons': 2097,
	'level-breakpoints': 5744
};

export function activateBoardSection(id: string): void {
	if (boardSectionState.active[id]) return;
	boardSectionState.active[id] = true;
	boardSectionState.version += 1;
}

export function activateAllBoardSections(): void {
	for (const id of Object.keys(boardSectionMinHeights)) activateBoardSection(id);
}

export function deactivateBoardSection(id: string): void {
	if (id === 'level-tokens' || !boardSectionState.active[id]) return;
	boardSectionState.active[id] = false;
	boardSectionState.version += 1;
}

export function markBoardSectionLoaded(id: string): void {
	if (boardSectionState.loaded[id]) return;
	boardSectionState.loaded[id] = true;
	boardSectionState.loadedVersion += 1;
}
