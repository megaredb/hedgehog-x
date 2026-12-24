import type { TelegramStickerPackPreview } from '$lib/entities/broadcast';

export const BROADCAST_ASSETS_API = '/api/admin/broadcast-assets';

export interface BroadcastAssetMutation {
	action: string;
	fields?: Record<string, string>;
	file?: File;
}

export interface BroadcastAssetPayload {
	message?: string;
	queued?: boolean;
	preview?: TelegramStickerPackPreview;
	packId?: string;
}

export interface BroadcastAssetResponse {
	ok: boolean;
	payload: BroadcastAssetPayload | null;
}

export function buildBroadcastAssetBody({
	action,
	fields = {},
	file
}: BroadcastAssetMutation): FormData {
	const body = new FormData();
	body.set('action', action);
	for (const [key, value] of Object.entries(fields)) body.set(key, value);
	if (file) body.set('file', file);
	return body;
}

export async function postBroadcastAssetForm(body: FormData): Promise<BroadcastAssetResponse> {
	const res = await fetch(BROADCAST_ASSETS_API, { method: 'POST', body });
	const payload = (await res.json().catch(() => null)) as BroadcastAssetPayload | null;
	return { ok: res.ok, payload };
}

/** Dialog variant: throws the server message so the caller can show it inline. */
export async function postBroadcastAssetAction(body: FormData): Promise<BroadcastAssetPayload> {
	const { ok, payload } = await postBroadcastAssetForm(body);
	if (!ok) {
		throw new Error(
			typeof payload?.message === 'string' ? payload.message : 'Не удалось выполнить запрос'
		);
	}
	return payload ?? {};
}
