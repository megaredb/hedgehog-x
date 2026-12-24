// Reader of the dev board breakdown source index. The board page is dev-only;
// an admin/author session receives the list of readable src files. Links stay
// hidden until that list confirms the label points at a real source file.

const SOURCE_IN_LABEL_RE = /src\/(?:lib|routes)\/[\w./[\]@-]+\.(?:svelte|ts|css)/;

export const breakdownSources = $state({
	loaded: false,
	paths: [] as string[]
});

let pending: Promise<void> | null = null;

export function ensureBreakdownSources(): void {
	if (breakdownSources.loaded || pending || typeof window === 'undefined') return;
	pending = fetch('/dev/ui-board/breakdown/sources', { headers: { accept: 'application/json' } })
		.then(async (response) => {
			if (!response.ok) return;
			const payload: unknown = await response.json();
			const paths = (payload as { paths?: unknown }).paths;
			if (!Array.isArray(paths)) return;
			breakdownSources.paths = paths.filter((item): item is string => typeof item === 'string');
			breakdownSources.loaded = true;
		})
		.catch(() => {})
		.finally(() => {
			pending = null;
		});
}

export function hasBreakdownSource(path: string): boolean {
	return breakdownSources.loaded && breakdownSources.paths.includes(path);
}

/** Extract the first existing-looking src/... path from a specimen label. */
export function extractBreakdownSource(label: string): string | null {
	return SOURCE_IN_LABEL_RE.exec(label)?.[0] ?? null;
}

function withQuery(values: Record<string, string>): string {
	return Object.entries(values)
		.map(([key, value]) => encodeURIComponent(key) + '=' + encodeURIComponent(value))
		.join('&');
}

export function breakdownFilePath(path: string): string {
	return '/dev/ui-board/breakdown?' + withQuery({ file: path });
}

export function breakdownPagePath(path: string, label?: string): string {
	const values: Record<string, string> = { page: path };
	if (label) values.label = label;
	return '/dev/ui-board/breakdown?' + withQuery(values);
}
