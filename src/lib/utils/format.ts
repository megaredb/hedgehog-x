/** Human-readable byte size for UI. */
export function formatBytes(bytes: number): string {
	if (!Number.isFinite(bytes) || bytes <= 0) return '0 Б';
	const units = ['Б', 'КБ', 'МБ', 'ГБ'];
	const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
	const value = bytes / Math.pow(1024, index);
	return (index === 0 ? Math.round(value) : value.toFixed(1)) + ' ' + units[index];
}

/**
 * Formats a volume's short label: uses explicit `displayLabel` for non-numbered
 * volumes/extras (e.g. "Спецвыпуск", "Том 2.5") or falls back to `Том N`.
 */
export function formatVolumeLabel(
	volume: { displayLabel?: string | null; volumeNumber?: number | null } | null | undefined
): string {
	if (!volume) return 'Том 1';
	const custom = volume.displayLabel?.trim();
	if (custom) return custom;
	// Unofficial volumes have no public number; callers hide the empty label.
	if (volume.volumeNumber == null) return '';
	return `Том ${volume.volumeNumber}`;
}
