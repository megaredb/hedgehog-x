import { listMediaFiles } from '$lib/server/storage/r2';

export interface BroadcastCoverOption {
	url: string;
	label: string;
}

/** Every image currently stored in R2 (or the local media fallback), for the cover gallery. */
export async function loadBroadcastImageCoverOptions(): Promise<BroadcastCoverOption[]> {
	const options = new Map<string, string>();
	let cursor: string | null = null;
	let pages = 0;
	do {
		const page = await listMediaFiles({ type: 'image', cursor });
		for (const file of page.files) {
			if (!file.url) continue;
			const label = file.alt?.trim() || file.name?.trim() || file.key;
			if (!options.has(file.url)) options.set(file.url, label);
		}
		cursor = page.nextCursor;
		pages += 1;
	} while (cursor && pages < 20);
	return [...options.entries()].map(([url, label]) => ({ url, label }));
}
