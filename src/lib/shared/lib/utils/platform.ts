/** True for Apple platforms that use the square-and-arrow share glyph. */
export function isApplePlatform(userAgent: string, platform = '', maxTouchPoints = 0): boolean {
	if (/iPhone|iPad|iPod|Macintosh/i.test(userAgent)) return true;
	if (/Mac|iPhone|iPad|iPod/i.test(platform)) return true;
	// iPadOS 13+ reports a Macintosh-looking desktop UA. It is marked by touch.
	return /Mac/i.test(platform) && maxTouchPoints > 1;
}

export function isAppleDevice(): boolean {
	if (typeof navigator === 'undefined') return false;
	const userAgentData = (navigator as Navigator & { userAgentData?: { platform?: string } })
		.userAgentData;
	return isApplePlatform(
		navigator.userAgent ?? '',
		userAgentData?.platform || navigator.platform || '',
		navigator.maxTouchPoints ?? 0
	);
}
