const DRIVE_ID_RE = /^[A-Za-z0-9_-]{20,100}$/;
const DRIVE_FOLDER_PATH_RE = /^\/drive\/(?:u\/\d+\/)?folders\/([A-Za-z0-9_-]{20,100})\/?$/;
const ALLOWED_DRIVE_HOSTS = new Set(['drive.google.com', 'drive.usercontent.google.com']);

export function isValidDriveId(value: string): boolean {
	return DRIVE_ID_RE.test(value);
}

/**
 * Accepts only a bare Drive id or a https://drive.google.com/drive/[u/N/]folders/<id> link.
 * Everything else (other hosts, ports, userinfo, query-provided URLs) is rejected.
 */
export function parseDriveFolderReference(raw: string): string | null {
	const value = raw.trim();
	if (!value) return null;
	if (isValidDriveId(value)) return value;
	let parsed: URL;
	try {
		parsed = new URL(value);
	} catch {
		return null;
	}
	if (parsed.protocol !== 'https:') return null;
	if (parsed.hostname !== 'drive.google.com') return null;
	if (parsed.port || parsed.username || parsed.password) return null;
	const match = DRIVE_FOLDER_PATH_RE.exec(parsed.pathname);
	return match?.[1] ?? null;
}

export function isAllowedDriveHost(hostname: string): boolean {
	return ALLOWED_DRIVE_HOSTS.has(hostname.toLowerCase());
}

export function buildDriveFolderPageUrl(folderId: string): string {
	if (!isValidDriveId(folderId)) throw new Error('Некорректный идентификатор папки Google Drive');
	const url = new URL('https://drive.google.com/drive/folders/' + folderId);
	url.searchParams.set('usp', 'sharing');
	return url.toString();
}

export function buildDriveDownloadUrl(fileId: string): string {
	if (!isValidDriveId(fileId)) throw new Error('Некорректный идентификатор файла Google Drive');
	const url = new URL('https://drive.usercontent.google.com/download');
	url.searchParams.set('id', fileId);
	url.searchParams.set('export', 'download');
	url.searchParams.set('confirm', 't');
	return url.toString();
}
