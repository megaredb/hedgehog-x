import http from 'node:http';
import https from 'node:https';
import { createLogger } from '$lib/shared/lib/logger';
import type {
	TelegramStickerMeta,
	TelegramStickerSetMeta
} from '$lib/entities/broadcast/telegram-stickers';

const log = createLogger('TelegramApi');
let env: Record<string, string | undefined> = process.env;
try {
	const dynamicPrivate = await import('$env/dynamic/private');
	if (dynamicPrivate?.env) env = dynamicPrivate.env as Record<string, string | undefined>;
} catch {
	// Standalone tsx/worker context.
}
const API_BASE = (env.TELEGRAM_API_BASE_URL?.trim() || 'https://api.telegram.org').replace(
	/\/$/,
	''
);
const TOKEN = env.TELEGRAM_BOT_TOKEN?.trim() ?? '';
const TIMEOUT_MS = 15000;
const MAX_BODY_BYTES = 1024 * 1024;

export class TelegramApiError extends Error {
	status: number;
	description: string;
	retryAfter: number | null;
	migrateToChatId: number | null;

	constructor(
		status: number,
		description: string,
		retryAfter: number | null = null,
		migrateToChatId: number | null = null
	) {
		super(description);
		this.name = 'TelegramApiError';
		this.status = status;
		this.description = description;
		this.retryAfter = retryAfter;
		this.migrateToChatId = migrateToChatId;
	}
}

interface TelegramResponse<T> {
	ok: boolean;
	result?: T;
	description?: string;
	error_code?: number;
	parameters?: { retry_after?: number; migrate_to_chat_id?: number };
}

export interface TelegramUser {
	id: number;
	is_bot: boolean;
	first_name: string;
	username?: string;
}

export interface TelegramChat {
	id: number;
	type: 'private' | 'group' | 'supergroup' | 'channel';
	title?: string;
	username?: string;
}

export interface TelegramChatMember {
	status: 'creator' | 'administrator' | 'member' | 'restricted' | 'left' | 'kicked';
	user: TelegramUser;
	is_member?: boolean;
}

export interface TelegramWebhookInfo {
	url: string;
	has_custom_certificate: boolean;
	pending_update_count: number;
	last_error_date?: number;
	last_error_message?: string;
	allowed_updates?: string[];
}

export function telegramCall<T>(method: string, params: Record<string, unknown> = {}): Promise<T> {
	if (!TOKEN) return Promise.reject(new TelegramApiError(0, 'TELEGRAM_BOT_TOKEN не настроен'));

	let endpoint: URL;
	try {
		endpoint = new URL(`${API_BASE}/bot${TOKEN}/${method}`);
	} catch {
		log.warn(`${method}: invalid Telegram API URL configuration`);
		return Promise.reject(new TelegramApiError(0, 'Некорректная конфигурация Telegram API'));
	}
	const transport = endpoint.protocol === 'http:' ? http : https;
	const body = JSON.stringify(params);

	return new Promise<T>((resolve, reject) => {
		let settled = false;
		const overallTimer = setTimeout(() => {
			request.destroy(new Error('timeout'));
		}, TIMEOUT_MS);
		const fail = (error: TelegramApiError) => {
			if (settled) return;
			settled = true;
			clearTimeout(overallTimer);
			reject(error);
		};
		const succeed = (value: T) => {
			if (settled) return;
			settled = true;
			clearTimeout(overallTimer);
			resolve(value);
		};

		const request = transport.request(
			{
				protocol: endpoint.protocol,
				hostname: endpoint.hostname,
				port: endpoint.port || undefined,
				path: endpoint.pathname + endpoint.search,
				method: 'POST',
				family: 4,
				headers: {
					'content-type': 'application/json',
					'content-length': Buffer.byteLength(body)
				}
			},
			(response) => {
				let raw = '';
				let receivedBytes = 0;
				response.setEncoding('utf8');
				response.on('error', (error) => {
					const message = error instanceof Error ? error.message : 'response error';
					log.warn(`${method}: response failed`, message);
					fail(new TelegramApiError(0, `Telegram недоступен: ${message}`));
				});
				response.on('data', (chunk: string) => {
					receivedBytes += Buffer.byteLength(chunk, 'utf8');
					if (receivedBytes > MAX_BODY_BYTES) {
						request.destroy();
						response.destroy();
						fail(new TelegramApiError(0, 'Ответ Telegram превышает допустимый размер'));
						return;
					}
					raw += chunk;
				});
				response.on('end', () => {
					let data: TelegramResponse<T> | null;
					try {
						data = JSON.parse(raw) as TelegramResponse<T>;
					} catch {
						data = null;
					}
					const status = response.statusCode ?? 0;
					if (status < 200 || status >= 300 || !data?.ok) {
						fail(
							new TelegramApiError(
								data?.error_code ?? status,
								data?.description || `HTTP ${status}`,
								data?.parameters?.retry_after ?? null,
								data?.parameters?.migrate_to_chat_id ?? null
							)
						);
						return;
					}
					succeed(data.result as T);
				});
			}
		);

		request.setTimeout(TIMEOUT_MS, () => {
			request.destroy(new Error('timeout'));
		});
		request.on('error', (error) => {
			const message = error instanceof Error ? error.message : 'network error';
			log.warn(`${method}: request failed`, message);
			fail(new TelegramApiError(0, `Telegram недоступен: ${message}`));
		});
		request.end(body);
	});
}

export function getMe(): Promise<TelegramUser> {
	return telegramCall<TelegramUser>('getMe');
}

export function getChat(chatId: string): Promise<TelegramChat> {
	return telegramCall<TelegramChat>('getChat', { chat_id: chatId });
}

export function getChatMember(chatId: string, userId: string): Promise<TelegramChatMember> {
	return telegramCall<TelegramChatMember>('getChatMember', {
		chat_id: chatId,
		user_id: userId
	});
}

export function getWebhookInfo(): Promise<TelegramWebhookInfo> {
	return telegramCall<TelegramWebhookInfo>('getWebhookInfo');
}

export function setWebhook(params: {
	url: string;
	secretToken: string;
	allowedUpdates?: string[];
}): Promise<boolean> {
	return telegramCall<boolean>('setWebhook', {
		url: params.url,
		secret_token: params.secretToken,
		allowed_updates: params.allowedUpdates ?? ['chat_member', 'my_chat_member']
	});
}

export function isActiveMemberStatus(status: TelegramChatMember['status']): boolean {
	return status === 'creator' || status === 'administrator' || status === 'member';
}

export function isActiveMember(member: TelegramChatMember): boolean {
	if (isActiveMemberStatus(member.status)) return true;
	return member.status === 'restricted' && member.is_member === true;
}

export interface TelegramPhotoSize {
	file_id: string;
	file_unique_id?: string;
	width?: number;
	height?: number;
	file_size?: number;
}

export interface TelegramMessage {
	message_id: number;
	date?: number;
	text?: string;
	caption?: string;
	photo?: TelegramPhotoSize[];
}

/** Upload a real photo file (multipart/form-data) once; Telegram returns reusable file_id values. */
export async function telegramUploadPhoto(params: {
	chatId: string;
	photo: Blob;
	fileName?: string;
	caption?: string;
	parseMode?: 'HTML';
	disableNotification?: boolean;
	replyMarkup?: unknown;
}): Promise<TelegramMessage | null> {
	if (!TOKEN) throw new TelegramApiError(0, 'TELEGRAM_BOT_TOKEN не настроен');
	const form = new FormData();
	form.set('chat_id', params.chatId);
	form.set('caption', params.caption ?? '');
	form.set('parse_mode', params.parseMode ?? 'HTML');
	if (params.disableNotification) form.set('disable_notification', 'true');
	if (params.replyMarkup !== undefined) {
		form.set('reply_markup', JSON.stringify(params.replyMarkup));
	}
	form.set('photo', params.photo, params.fileName ?? 'notification-photo.jpg');

	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
	try {
		const response = await fetch(`${API_BASE}/bot${TOKEN}/sendPhoto`, {
			method: 'POST',
			body: form,
			signal: controller.signal
		});
		const raw = await response.text();
		let data: TelegramResponse<TelegramMessage> | null;
		try {
			data = JSON.parse(raw) as TelegramResponse<TelegramMessage>;
		} catch {
			data = null;
		}
		if (!response.ok || !data?.ok) {
			throw new TelegramApiError(
				data?.error_code ?? response.status,
				data?.description || `HTTP ${response.status}`,
				data?.parameters?.retry_after ?? null,
				data?.parameters?.migrate_to_chat_id ?? null
			);
		}
		return data.result ?? null;
	} catch (error) {
		if (error instanceof TelegramApiError) throw error;
		const message = error instanceof Error ? error.message : 'network error';
		throw new TelegramApiError(0, `Telegram недоступен: ${message}`);
	} finally {
		clearTimeout(timer);
	}
}

/** Best-effort delete of a message previously sent by the bot. */
export function deleteTelegramMessage(chatId: string, messageId: number): Promise<boolean> {
	return telegramCall<boolean>('deleteMessage', {
		chat_id: chatId,
		message_id: messageId
	});
}

export interface TelegramSticker extends TelegramStickerMeta {
	thumbnail?: TelegramPhotoSize;
	set_name?: string;
	premium_animation?: TelegramFile;
	mask_position?: unknown;
	custom_emoji_id?: string;
	needs_repainting?: boolean;
}

export interface TelegramStickerSet extends TelegramStickerSetMeta {
	stickers: TelegramSticker[];
	thumbnail?: TelegramPhotoSize;
}

export interface TelegramFile {
	file_id: string;
	file_unique_id?: string;
	file_size?: number;
	file_path?: string;
}

export function getStickerSet(name: string): Promise<TelegramStickerSet> {
	return telegramCall<TelegramStickerSet>('getStickerSet', { name });
}

export function getFile(fileId: string): Promise<TelegramFile> {
	return telegramCall<TelegramFile>('getFile', { file_id: fileId });
}

function parseTelegramFilePath(filePath: string): string[] | null {
	if (!filePath || filePath.startsWith('/') || filePath.includes('\\') || filePath.includes('\0')) {
		return null;
	}
	const parts = filePath.split('/');
	if (
		parts.some((part) => !part || part === '.' || part === '..' || !/^[A-Za-z0-9._-]+$/.test(part))
	) {
		return null;
	}
	return parts;
}

/** Download a getFile result server-side; never expose the tokenised URL. */
export async function downloadTelegramFile(filePath: string, maxBytes: number): Promise<Buffer> {
	if (!TOKEN) throw new TelegramApiError(0, 'TELEGRAM_BOT_TOKEN не настроен');
	const parts = parseTelegramFilePath(filePath);
	if (!parts || !Number.isFinite(maxBytes) || maxBytes <= 0) {
		throw new TelegramApiError(0, 'Telegram вернул некорректный путь к файлу');
	}

	let endpoint: URL;
	try {
		endpoint = new URL(
			`${API_BASE}/file/bot${TOKEN}/${parts.map((part) => encodeURIComponent(part)).join('/')}`
		);
	} catch {
		throw new TelegramApiError(0, 'Некорректная конфигурация Telegram API');
	}
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
	try {
		const response = await fetch(endpoint, { method: 'GET', signal: controller.signal });
		if (!response.ok) {
			let data: TelegramResponse<unknown> | null = null;
			try {
				data = JSON.parse(await response.text()) as TelegramResponse<unknown>;
			} catch {
				data = null;
			}
			throw new TelegramApiError(
				data?.error_code ?? response.status,
				data?.description || `HTTP ${response.status}`,
				data?.parameters?.retry_after ?? null,
				data?.parameters?.migrate_to_chat_id ?? null
			);
		}
		const contentLength = Number(response.headers.get('content-length') ?? '');
		if (Number.isFinite(contentLength) && contentLength > maxBytes) {
			await response.body?.cancel();
			throw new TelegramApiError(0, 'Файл стикера превышает допустимый размер.');
		}
		if (!response.body) {
			const data = new Uint8Array(await response.arrayBuffer());
			if (data.byteLength > maxBytes) {
				throw new TelegramApiError(0, 'Файл стикера превышает допустимый размер.');
			}
			return Buffer.from(data);
		}

		const reader = response.body.getReader();
		const chunks: Uint8Array[] = [];
		let total = 0;
		try {
			for (;;) {
				const { done, value } = await reader.read();
				if (done) break;
				if (!value) continue;
				total += value.byteLength;
				if (total > maxBytes) {
					await reader.cancel().catch(() => undefined);
					throw new TelegramApiError(0, 'Файл стикера превышает допустимый размер.');
				}
				chunks.push(value);
			}
		} finally {
			reader.releaseLock();
		}
		return Buffer.concat(
			chunks.map((chunk) => Buffer.from(chunk)),
			total
		);
	} catch (error) {
		if (error instanceof TelegramApiError) throw error;
		const message =
			error instanceof Error && error.name === 'AbortError'
				? 'timeout'
				: error instanceof Error
					? error.message
					: 'network error';
		throw new TelegramApiError(0, `Telegram недоступен: ${message}`);
	} finally {
		clearTimeout(timer);
	}
}
