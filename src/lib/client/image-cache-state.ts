const STORAGE_KEY = 'hedgehog:loaded-images';
let loaded: Set<string> | null = null;

function getLoaded(): Set<string> {
	if (typeof localStorage === 'undefined') return new Set();
	if (loaded) return loaded;
	try {
		const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
		loaded = new Set(Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : []);
	} catch {
		loaded = new Set();
	}
	return loaded;
}

export function isImageReady(src: string | null | undefined): boolean {
	return Boolean(src && getLoaded().has(src));
}

export function markImageReady(src: string | null | undefined): void {
	if (!src) return;
	const set = getLoaded();
	if (set.has(src)) return;
	set.add(src);
	if (set.size > 300) set.delete(set.values().next().value ?? '');
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify([...set]));
	} catch {
		// Private mode or storage full; the in-memory marker still helps this session.
	}
}
