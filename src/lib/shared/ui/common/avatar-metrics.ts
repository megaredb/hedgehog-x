export interface AvatarMetrics {
	diameter: number;
	frameWidth: number;
	badgeSize: number;
	badgeFontSize: number;
	fallbackFontSize: number;
}

/** Pure sizing rules for UserAvatar; `size` is clamped to the supported 16..160px range. */
export function getAvatarMetrics(size: number): AvatarMetrics {
	const diameter = Number.isFinite(size) ? Math.max(16, Math.min(160, Math.round(size))) : 40;
	const badgeSize = Math.max(12, Math.min(22, Math.round(diameter * 0.42)));
	return {
		diameter,
		frameWidth: diameter >= 56 ? 3 : 2,
		badgeSize,
		badgeFontSize: Math.max(9, Math.round(badgeSize * 0.7)),
		fallbackFontSize: Math.max(10, Math.round(diameter * 0.4))
	};
}
