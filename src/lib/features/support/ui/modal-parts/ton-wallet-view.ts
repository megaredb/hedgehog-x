import type { TonProofPayload } from '$lib/features/client';
import { strings } from '$lib/shared/constants';

export type TonWalletBrandName = 'walt' | 'telegram' | null;
export type TonWalletConnectStatus = 'loading' | 'ready' | 'opening' | 'error';

export interface TonManifestContext {
	manifestUrl: string;
	origin: string;
	protocol: string;
	hostname: string;
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const NETWORK_ERROR_RE = /importing a module script|failed to fetch|networkerror|network request/i;

export function tonManifestCandidates({
	manifestUrl,
	origin,
	protocol,
	hostname
}: TonManifestContext): string[] {
	const configured = manifestUrl.trim();
	const originCandidate = `${origin}/tonconnect-manifest.json`;
	const preferConfigured =
		configured.startsWith('https:') && protocol === 'http:' && !LOCAL_HOSTS.has(hostname);
	return [
		...new Set([
			...(preferConfigured ? [configured] : []),
			originCandidate,
			...(configured ? [configured] : [])
		])
	];
}

export function isTonManifestPayload(value: unknown): boolean {
	if (!value || typeof value !== 'object') return false;
	const manifest = value as { url?: unknown; iconUrl?: unknown };
	return typeof manifest.url === 'string' && typeof manifest.iconUrl === 'string';
}

export function tonWalletErrorText(value: unknown, online = true): string {
	if (!online) return strings.support.tonOfflineMessage;
	const message =
		value instanceof Error
			? value.message
			: typeof value === 'string'
				? value
				: strings.support.tonConnectFailed;
	if (/manifest/i.test(message)) return strings.support.tonManifestError;
	if (NETWORK_ERROR_RE.test(message)) return strings.support.tonOfflineMessage;
	return message || strings.support.tonConnectFailed;
}

export function tonWalletBrandLabel(
	brand: TonWalletBrandName,
	appName: string | null | undefined
): string {
	if (brand === 'walt') return 'Walt';
	if (brand === 'telegram') return 'Telegram';
	return appName || strings.support.tonWalletFallback;
}

export function shortTonAddress(address: string): string {
	return address.length > 12 ? `${address.slice(0, 4)}…${address.slice(-4)}` : address;
}

export function tonChainLabel(chain: string): string {
	if (chain === '-239') return 'TON Mainnet';
	if (chain === '-3') return 'TON Testnet';
	return chain;
}

export function extractTonProof(wallet: unknown): TonProofPayload | null {
	if (!wallet || typeof wallet !== 'object') return null;
	const connectItems = (wallet as { connectItems?: unknown }).connectItems;
	if (!connectItems || typeof connectItems !== 'object') return null;
	const tonProof = (connectItems as { tonProof?: unknown }).tonProof;
	if (!tonProof || typeof tonProof !== 'object') return null;
	const proof = (tonProof as { proof?: unknown }).proof;
	if (!proof || typeof proof !== 'object' || Array.isArray(proof)) return null;
	return proof as TonProofPayload;
}
export function isTonConnectBusy(status: TonWalletConnectStatus): boolean {
	return status === 'loading' || status === 'opening';
}
