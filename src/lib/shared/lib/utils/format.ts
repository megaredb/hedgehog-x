import strings from '$lib/shared/constants/strings';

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
 * Byte size for storage estimates: 0 МБ for empty, whole КБ, two decimals for МБ/ГБ/ТБ.
 * Kept separate from formatBytes so the settings UI copy stays unchanged.
 */
export function formatStorageBytes(bytes: number | null | undefined): string {
	if (bytes === null || bytes === undefined || isNaN(bytes) || bytes <= 0) {
		return strings.helpers.zeroMb;
	}
	const units = strings.helpers.byteUnitsExtended;
	let value = bytes;
	let unitIndex = 0;
	while (value >= 1024 && unitIndex < units.length - 1) {
		value /= 1024;
		unitIndex++;
	}
	const decimals = unitIndex === 0 ? 0 : unitIndex === 1 ? 0 : 2;
	return `${value.toFixed(decimals)} ${units[unitIndex]}`;
}

/** Byte size for offline cache progress: 0 МБ, whole КБ, one-decimal МБ. */
export function formatCacheBytes(bytes: number): string {
	if (!bytes || bytes <= 0) return strings.layout.bytesZeroMb;
	if (bytes < 1024 * 1024) return strings.layout.bytesKb(Math.max(1, Math.round(bytes / 1024)));
	return strings.layout.bytesMb((bytes / 1024 / 1024).toFixed(1));
}

/** Estimated remaining time for offline cache progress. */
export function formatEta(seconds: number): string {
	if (!seconds || seconds <= 0) return strings.layout.etaLessThanMinute;
	const minutes = Math.floor(seconds / 60);
	const rest = seconds % 60;
	return minutes > 0 ? strings.layout.etaMinutes(minutes, rest) : strings.layout.etaSeconds(rest);
}

/**
 * Russian word duration for broadcast programs: «45 сек», «12 мин», «1 ч 5 мин».
 * When `includeSeconds` is false, sub-minute durations render as «0 мин».
 */
export function formatBroadcastDuration(
	seconds: number,
	options: { includeSeconds?: boolean } = {}
): string {
	const safe = Math.max(0, Math.floor(seconds));
	if ((options.includeSeconds ?? true) && safe < 60)
		return strings.broadcasts.durationSecShort(safe);
	const hours = Math.floor(safe / 3600);
	const minutes = Math.floor((safe % 3600) / 60);
	return hours > 0
		? strings.broadcasts.durationHoursMinutes(hours, minutes)
		: strings.broadcasts.durationMinutes(minutes);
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
