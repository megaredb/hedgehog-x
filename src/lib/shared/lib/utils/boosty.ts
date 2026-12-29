export function getBoostyDonateUrl(url: string): string {
	const trimmed = url.trim();
	if (!trimmed) return '';

	try {
		const parsed = new URL(trimmed);
		parsed.search = '';
		parsed.hash = '';
		parsed.pathname = `${parsed.pathname.replace(/\/+$/, '')}/donate`;
		return parsed.toString();
	} catch {
		return `${trimmed.replace(/\/+$/, '')}/donate`;
	}
}
