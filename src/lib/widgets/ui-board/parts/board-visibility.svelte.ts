export type BoardProvenance = 'real' | 'forced' | 'mock';

export const boardVisibility = $state({
	real: true,
	forced: true,
	mock: true
});

export function provenanceVisible(value: BoardProvenance): boolean {
	return boardVisibility[value];
}
