import { DRIVE_LISTING_PAGE_SIZE } from '$lib/entities/drive/limits';
import { buildDriveFolderPageUrl, isValidDriveId } from '$lib/entities/drive/urls';
import { readLimitedResponseText } from '$lib/server/og-preview';
import { fetchAllowedDrive } from '$lib/server/drive/http';

export const DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder';
const DRIVE_LISTING_MAX_BYTES = 2 * 1024 * 1024;
const DRIVE_LISTING_TIMEOUT_MS = 15_000;

export interface DriveFolderEntry {
	id: string;
	name: string;
	mimeType: string;
	size: number | null;
	modifiedAt: string | null;
	isFolder: boolean;
}

export interface DriveFolderListing {
	id: string;
	name: string;
	folders: DriveFolderEntry[];
	files: DriveFolderEntry[];
	truncated: boolean;
}

export class DriveListingError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'DriveListingError';
	}
}

function extractListingLiteral(html: string): string | null {
	const marker = "window['_DRIVE_ivd']";
	const markerIndex = html.indexOf(marker);
	if (markerIndex < 0) return null;
	let i = markerIndex + marker.length;
	while (i < html.length && /\s/.test(html[i] ?? '')) i += 1;
	if (html[i] !== '=') return null;
	i += 1;
	while (i < html.length && /\s/.test(html[i] ?? '')) i += 1;
	const quote = html[i];
	if (quote !== "'" && quote !== '"') return null;
	const start = i;
	i += 1;
	while (i < html.length) {
		const ch = html[i];
		if (ch === '\\') {
			i += 2;
			continue;
		}
		if (ch === quote) return html.slice(start, i + 1);
		i += 1;
	}
	return null;
}

/** Decodes the JS single-quoted string literal Google embeds without eval. */
export function decodeDriveStringLiteral(literal: string): string | null {
	if (literal.length < 2) return null;
	const quote = literal[0];
	if ((quote !== "'" && quote !== '"') || literal[literal.length - 1] !== quote) return null;
	let out = '';
	for (let i = 1; i < literal.length - 1; i += 1) {
		const ch = literal[i] ?? '';
		if (ch !== '\\') {
			out += ch;
			continue;
		}
		i += 1;
		if (i >= literal.length - 1) return null;
		const esc = literal[i] ?? '';
		if (esc === 'x') {
			const hex = literal.slice(i + 1, i + 3);
			if (!/^[0-9a-fA-F]{2}$/.test(hex)) return null;
			out += String.fromCharCode(Number.parseInt(hex, 16));
			i += 2;
		} else if (esc === 'u') {
			if (literal[i + 1] === '{') {
				const end = literal.indexOf('}', i + 2);
				if (end < 0) return null;
				const hex = literal.slice(i + 2, end);
				if (!/^[0-9a-fA-F]{1,6}$/.test(hex)) return null;
				out += String.fromCodePoint(Number.parseInt(hex, 16));
				i = end;
			} else {
				const hex = literal.slice(i + 1, i + 5);
				if (!/^[0-9a-fA-F]{4}$/.test(hex)) return null;
				out += String.fromCharCode(Number.parseInt(hex, 16));
				i += 4;
			}
		} else if (esc === 'n') {
			out += '\n';
		} else if (esc === 'r') {
			out += '\r';
		} else if (esc === 't') {
			out += '\t';
		} else if (esc === 'b') {
			out += '\b';
		} else if (esc === 'f') {
			out += '\f';
		} else {
			out += esc;
		}
	}
	return out;
}

function decodeHtmlEntities(value: string): string {
	const named: Record<string, string> = {
		amp: '&',
		lt: '<',
		gt: '>',
		quot: '"',
		apos: "'",
		nbsp: ' '
	};
	return value.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (match, entity: string) => {
		if (entity[0] === '#') {
			const code =
				entity[1]?.toLowerCase() === 'x'
					? Number.parseInt(entity.slice(2), 16)
					: Number.parseInt(entity.slice(1), 10);
			if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) return String.fromCodePoint(code);
			return match;
		}
		return named[entity.toLowerCase()] ?? match;
	});
}

function extractFolderTitle(html: string): string {
	const match = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
	if (!match) return '';
	return decodeHtmlEntities(match[1] ?? '')
		.replace(/\s+[–—-]\s+Google Drive\s*$/i, '')
		.trim();
}

function toModifiedAt(value: unknown): string | null {
	if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function parseDriveListingData(data: unknown): {
	folders: DriveFolderEntry[];
	files: DriveFolderEntry[];
	truncated: boolean;
} {
	if (!Array.isArray(data) || !Array.isArray(data[0])) {
		throw new DriveListingError('Не удалось разобрать список файлов Google Drive');
	}
	const rows = data[0] as unknown[];
	const folders: DriveFolderEntry[] = [];
	const files: DriveFolderEntry[] = [];
	for (const raw of rows) {
		if (!Array.isArray(raw)) continue;
		const id = typeof raw[0] === 'string' ? raw[0] : '';
		const name = typeof raw[2] === 'string' ? raw[2] : '';
		const mimeType = typeof raw[3] === 'string' ? raw[3] : 'application/octet-stream';
		if (!id || !name || !isValidDriveId(id)) continue;
		const isFolder = mimeType === DRIVE_FOLDER_MIME;
		const sizeValue = raw[13];
		const sizeNumber =
			typeof sizeValue === 'number'
				? sizeValue
				: typeof sizeValue === 'string'
					? Number(sizeValue)
					: Number.NaN;
		const size =
			!isFolder && Number.isFinite(sizeNumber) && sizeNumber > 0 ? Math.trunc(sizeNumber) : null;
		const entry: DriveFolderEntry = {
			id,
			name,
			mimeType,
			size,
			modifiedAt: toModifiedAt(raw[10]),
			isFolder
		};
		if (isFolder) folders.push(entry);
		else files.push(entry);
	}
	return { folders, files, truncated: rows.length >= DRIVE_LISTING_PAGE_SIZE };
}

export function extractDriveFolderListing(html: string, folderId: string): DriveFolderListing {
	const literal = extractListingLiteral(html);
	if (!literal) throw new DriveListingError('В ответе Google Drive не найден список файлов');
	const decoded = decodeDriveStringLiteral(literal);
	if (decoded === null)
		throw new DriveListingError('Не удалось декодировать список файлов Google Drive');
	let data: unknown;
	try {
		data = JSON.parse(decoded);
	} catch {
		throw new DriveListingError('Не удалось разобрать список файлов Google Drive');
	}
	const parsed = parseDriveListingData(data);
	return {
		id: folderId,
		name: extractFolderTitle(html),
		folders: parsed.folders,
		files: parsed.files,
		truncated: parsed.truncated
	};
}

export async function fetchDriveFolderListing(
	folderId: string,
	fetchImpl?: typeof fetch
): Promise<DriveFolderListing> {
	if (!isValidDriveId(folderId)) {
		throw new DriveListingError('Некорректный идентификатор папки Google Drive');
	}
	const response = await fetchAllowedDrive(
		buildDriveFolderPageUrl(folderId),
		{
			headers: { accept: 'text/html,application/xhtml+xml' },
			signal: AbortSignal.timeout(DRIVE_LISTING_TIMEOUT_MS)
		},
		fetchImpl
	);
	if (!response.ok) {
		await response.body?.cancel().catch(() => {});
		throw new DriveListingError('Google Drive вернул HTTP ' + response.status);
	}
	const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
	if (!contentType.includes('text/html')) {
		await response.body?.cancel().catch(() => {});
		throw new DriveListingError('Google Drive вернул не HTML со списком файлов');
	}
	const html = await readLimitedResponseText(response, DRIVE_LISTING_MAX_BYTES);
	return extractDriveFolderListing(html, folderId);
}
