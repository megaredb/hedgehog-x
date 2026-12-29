import { createHash, createPublicKey, verify } from 'node:crypto';
import { createLogger } from '$lib/shared/lib/logger';

const log = createLogger('TonProof');

const TONCENTER_URL = process.env.TONCENTER_API_URL ?? 'https://toncenter.com/api/v3';
const TONCENTER_KEY = process.env.TONCENTER_API_KEY ?? '';
const TON_PROOF_PREFIX = 'ton-proof-item-v2/';
const TON_CONNECT_PREFIX = 'ton-connect';
const MAX_SKEW_SECONDS = 300;

export interface TonProofDomain {
	lengthBytes: number;
	value: string;
}

export interface TonProof {
	timestamp: number | string;
	domain: TonProofDomain;
	payload: string;
	signature: string;
	stateInit?: string;
}

export interface TonProofVerification {
	ok: boolean;
	reason?: string;
}

function sha256(value: Buffer): Buffer {
	return createHash('sha256').update(value).digest();
}

/**
 * Builds the digest the wallet signs:
 * sha256(0xffff ++ "ton-connect" ++ sha256(message)),
 * where message = "ton-proof-item-v2/" ++ Address ++ AppDomain ++ Timestamp ++ Payload.
 */
export function buildTonProofDigest(input: {
	workchain: number;
	addressHash: Buffer;
	domain: string;
	timestamp: number;
	payload: string;
}): Buffer {
	const domainBytes = Buffer.from(input.domain, 'utf8');
	const workchain = Buffer.alloc(4);
	workchain.writeInt32BE(input.workchain, 0);
	const domainLength = Buffer.alloc(4);
	domainLength.writeUInt32LE(domainBytes.length, 0);
	const timestamp = Buffer.alloc(8);
	timestamp.writeBigUInt64LE(BigInt(input.timestamp), 0);
	const message = Buffer.concat([
		Buffer.from(TON_PROOF_PREFIX, 'utf8'),
		workchain,
		input.addressHash,
		domainLength,
		domainBytes,
		timestamp,
		Buffer.from(input.payload, 'utf8')
	]);
	return sha256(
		Buffer.concat([
			Buffer.from([0xff, 0xff]),
			Buffer.from(TON_CONNECT_PREFIX, 'utf8'),
			sha256(message)
		])
	);
}

export function verifyTonProofSignature(input: {
	workchain: number;
	addressHash: Buffer;
	domain: string;
	timestamp: number;
	payload: string;
	publicKey: Buffer;
	signature: Buffer;
}): boolean {
	try {
		const digest = buildTonProofDigest(input);
		const key = createPublicKey({
			key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), input.publicKey]),
			format: 'der',
			type: 'spki'
		});
		return verify(null, digest, key, input.signature);
	} catch (error) {
		log.warn('TON proof signature check failed:', error);
		return false;
	}
}

/** Reads get_public_key from the chain for the exact address. */
export async function fetchTonPublicKey(addressRaw: string): Promise<Buffer | null> {
	try {
		const headers: Record<string, string> = {
			Accept: 'application/json',
			'Content-Type': 'application/json'
		};
		if (TONCENTER_KEY) headers['X-API-Key'] = TONCENTER_KEY;
		const response = await fetch(TONCENTER_URL + '/runGetMethod', {
			method: 'POST',
			headers,
			body: JSON.stringify({ address: addressRaw, method: 'get_public_key', stack: [] }),
			signal: AbortSignal.timeout(15_000)
		});
		if (!response.ok) {
			log.warn('TonCenter runGetMethod returned ' + response.status);
			return null;
		}
		const payload = (await response.json()) as {
			exit_code?: number;
			stack?: Array<{ type?: string; value?: string }>;
		};
		if (payload.exit_code !== undefined && payload.exit_code !== 0) return null;
		const raw = payload.stack?.[0]?.value;
		if (typeof raw !== 'string' || !raw) return null;
		const hex = raw.startsWith('0x')
			? raw.slice(2)
			: /^\d+$/.test(raw)
				? BigInt(raw).toString(16)
				: raw;
		if (!/^[0-9a-fA-F]{64}$/.test(hex)) return null;
		return Buffer.from(hex, 'hex');
	} catch (error) {
		log.warn('Failed to fetch TON public key:', error);
		return null;
	}
}

export async function verifyTonProof(input: {
	addressRaw: string;
	proof: TonProof;
	expectedDomain: string;
}): Promise<TonProofVerification> {
	const { proof, expectedDomain } = input;
	const timestamp = Number(proof.timestamp);
	if (!Number.isInteger(timestamp) || timestamp <= 0) {
		return { ok: false, reason: 'timestamp' };
	}
	const now = Math.floor(Date.now() / 1000);
	if (Math.abs(now - timestamp) > MAX_SKEW_SECONDS) {
		return { ok: false, reason: 'timestamp' };
	}
	if (!proof.domain || typeof proof.domain.value !== 'string') {
		return { ok: false, reason: 'domain' };
	}
	if (proof.domain.value !== expectedDomain) {
		return { ok: false, reason: 'domain' };
	}
	const domainBytes = Buffer.from(proof.domain.value, 'utf8');
	if (proof.domain.lengthBytes !== domainBytes.length) {
		return { ok: false, reason: 'domain' };
	}
	if (typeof proof.signature !== 'string' || !proof.signature) {
		return { ok: false, reason: 'signature' };
	}
	const addressMatch = /^(-?\d+):([0-9a-fA-F]{64})$/.exec(input.addressRaw);
	if (!addressMatch) return { ok: false, reason: 'address' };
	const workchain = Number(addressMatch[1]);
	const addressHash = Buffer.from(addressMatch[2], 'hex');
	const publicKey = await fetchTonPublicKey(input.addressRaw);
	if (!publicKey) return { ok: false, reason: 'public_key' };
	let signature: Buffer;
	try {
		signature = Buffer.from(proof.signature, 'base64');
	} catch {
		return { ok: false, reason: 'signature' };
	}
	if (signature.length !== 64) return { ok: false, reason: 'signature' };
	const valid = verifyTonProofSignature({
		workchain,
		addressHash,
		domain: proof.domain.value,
		timestamp,
		payload: proof.payload,
		publicKey,
		signature
	});
	return valid ? { ok: true } : { ok: false, reason: 'signature' };
}
