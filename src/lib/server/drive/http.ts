import { isAllowedDriveHost } from '$lib/entities/drive/urls';

const MAX_DRIVE_REDIRECTS = 3;
const DRIVE_USER_AGENT = 'HedgehogX-DriveImport/1.0 (+https://hedgehog-inc.one)';

/**
 * Fetches an allowlisted Drive URL. Redirects are followed manually only while
 * they stay on drive.google.com / drive.usercontent.google.com.
 */
export async function fetchAllowedDrive(
	url: string,
	init: RequestInit = {},
	fetchImpl: typeof fetch = fetch
): Promise<Response> {
	let current: URL;
	try {
		current = new URL(url);
	} catch {
		throw new Error('Некорректный адрес Google Drive');
	}

	for (let hop = 0; hop <= MAX_DRIVE_REDIRECTS; hop += 1) {
		if (current.protocol !== 'https:' || current.port || !isAllowedDriveHost(current.hostname)) {
			throw new Error('Запрос к неразрешённому адресу Google Drive');
		}
		const headers = new Headers(init.headers);
		if (!headers.has('user-agent')) headers.set('user-agent', DRIVE_USER_AGENT);
		const response = await fetchImpl(current.toString(), {
			...init,
			headers,
			redirect: 'manual'
		});
		if (response.status >= 300 && response.status < 400) {
			const location = response.headers.get('location');
			await response.body?.cancel().catch(() => {});
			if (!location || hop === MAX_DRIVE_REDIRECTS) {
				throw new Error('Google Drive вернул недопустимый редирект');
			}
			let next: URL;
			try {
				next = new URL(location, current);
			} catch {
				throw new Error('Google Drive вернул некорректный редирект');
			}
			current = next;
			continue;
		}
		return response;
	}

	throw new Error('Google Drive вернул слишком много редиректов');
}
