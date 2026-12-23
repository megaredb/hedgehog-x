import strings from '$lib/constants/strings';

/** Number for statistics: up to one decimal, Russian comma. */
export function formatStatNumber(value: number, maximumFractionDigits = 1): string {
	if (!Number.isFinite(value)) return '0';
	return new Intl.NumberFormat('ru-RU', {
		maximumFractionDigits,
		minimumFractionDigits: 0
	}).format(value);
}

/**
 * Decimal hours for statistics, truncated (never rounded up) to one digit:
 * 62 h 58 min → 62.9 instead of 63.0. Pair with formatStatNumber for ru-RU UI.
 */
export function decimalHours(totalSeconds: number): number {
	const safeSeconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
	return Math.floor(safeSeconds / 360) / 10;
}

/** Localized hours for statistics in ru-RU: 62 h 58 min → «62,9». */
export function formatDecimalHours(totalSeconds: number): string {
	return formatStatNumber(decimalHours(totalSeconds));
}

/** Human-readable byte size for UI. */
export function formatBytes(bytes: number): string {
	if (!Number.isFinite(bytes) || bytes <= 0) return strings.helpers.zeroBytes;
	const units = strings.helpers.byteUnits;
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
	if (!volume) return strings.helpers.volumeOneFallback;
	const custom = volume.displayLabel?.trim();
	if (custom) return custom;
	// Unofficial volumes have no public number; callers hide the empty label.
	if (volume.volumeNumber == null) return '';
	return `${strings.helpers.volumePrefix}${volume.volumeNumber}`;
}
