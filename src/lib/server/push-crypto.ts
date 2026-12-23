import {
	createCipheriv,
	createECDH,
	createHmac,
	createPrivateKey,
	randomBytes,
	sign
} from 'node:crypto';

const RECORD_SIZE = 4096;
const VAPID_TOKEN_TTL_SECONDS = 12 * 60 * 60;

export interface PushSubscriptionKeys {
	endpoint: string;
	p256dh: string;
	auth: string;
}

export interface VapidConfig {
	privateKey: Buffer;
	publicKey: Buffer;
	subject: string;
}

export interface PushRequestOptions {
	vapid: VapidConfig;
	ttlSeconds?: number;
	urgency?: 'very-low' | 'low' | 'normal' | 'high';
	now?: Date;
}

function toBase64Url(value: Buffer | string): string {
	return Buffer.from(value).toString('base64url');
}

function hkdfExtract(salt: Buffer, ikm: Buffer): Buffer {
	return createHmac('sha256', salt).update(ikm).digest();
}

function hkdfExpand(prk: Buffer, info: Buffer, length: number): Buffer {
	const parts: Buffer[] = [];
	let previous = Buffer.alloc(0);
	let counter = 1;
	while (Buffer.concat(parts).length < length) {
		const hmac = createHmac('sha256', prk);
		hmac.update(previous);
		hmac.update(info);
		hmac.update(Buffer.from([counter++]));
		previous = hmac.digest();
		parts.push(previous);
	}
	return Buffer.concat(parts).subarray(0, length);
}

export function hkdf(salt: Buffer, ikm: Buffer, info: Buffer | string, length: number): Buffer {
	return hkdfExpand(
		hkdfExtract(salt, ikm),
		Buffer.isBuffer(info) ? info : Buffer.from(info),
		length
	);
}

/** Create the VAPID private/public key pair from a base64url raw P-256 scalar. */
export function deriveVapidPublicKey(privateKeyBase64Url: string): Buffer | null {
	try {
		const privateKey = Buffer.from(privateKeyBase64Url, 'base64url');
		if (privateKey.length !== 32) return null;
		const ecdh = createECDH('prime256v1');
		ecdh.setPrivateKey(privateKey);
		return Buffer.from(ecdh.getPublicKey());
	} catch {
		return null;
	}
}

export function loadVapidConfig(privateKeyBase64Url: string, subject: string): VapidConfig | null {
	try {
		const privateKey = Buffer.from(privateKeyBase64Url, 'base64url');
		if (privateKey.length !== 32 || !subject) return null;
		const ecdh = createECDH('prime256v1');
		ecdh.setPrivateKey(privateKey);
		const publicKey = Buffer.from(ecdh.getPublicKey());
		if (publicKey.length !== 65) return null;
		// Validate the scalar here; signing later also re-creates the key.
		const x = toBase64Url(publicKey.subarray(1, 33));
		const y = toBase64Url(publicKey.subarray(33, 65));
		createPrivateKey({
			key: { kty: 'EC', crv: 'P-256', x, y, d: toBase64Url(privateKey) },
			format: 'jwk'
		});
		return { privateKey, publicKey, subject };
	} catch {
		return null;
	}
}

export function createVapidAuthorization(
	endpoint: string,
	vapid: VapidConfig,
	now = new Date()
): string {
	const aud = new URL(endpoint).origin;
	const header = toBase64Url(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
	const payload = toBase64Url(
		JSON.stringify({
			aud,
			exp: Math.floor(now.getTime() / 1000) + VAPID_TOKEN_TTL_SECONDS,
			sub: vapid.subject
		})
	);
	const signingInput = header + '.' + payload;
	const x = toBase64Url(vapid.publicKey.subarray(1, 33));
	const y = toBase64Url(vapid.publicKey.subarray(33, 65));
	const key = createPrivateKey({
		key: {
			kty: 'EC',
			crv: 'P-256',
			x,
			y,
			d: vapid.privateKey.toString('base64url')
		},
		format: 'jwk'
	});
	const signature = sign('sha256', Buffer.from(signingInput), {
		key,
		dsaEncoding: 'ieee-p1363'
	});
	return (
		'vapid t=' +
		signingInput +
		'.' +
		signature.toString('base64url') +
		', k=' +
		toBase64Url(vapid.publicKey)
	);
}

function encryptPayload(
	payload: Buffer,
	uaPublicKey: Buffer,
	authSecret: Buffer,
	salt: Buffer
): Buffer {
	if (uaPublicKey.length !== 65 || authSecret.length !== 16) {
		throw new Error('Invalid push subscription keys');
	}
	const ecdh = createECDH('prime256v1');
	const asPublicKey = Buffer.from(ecdh.generateKeys());
	const asPrivateKey = ecdh.getPrivateKey();
	const ephemeral = createECDH('prime256v1');
	ephemeral.setPrivateKey(asPrivateKey);
	const sharedSecret = Buffer.from(ephemeral.computeSecret(uaPublicKey));

	const keyInfo = Buffer.concat([
		Buffer.from('WebPush: info', 'utf8'),
		Buffer.from([0x00]),
		uaPublicKey,
		asPublicKey
	]);
	const ikm = hkdf(authSecret, sharedSecret, keyInfo, 32);
	const prk = hkdfExtract(salt, ikm);
	const cek = hkdfExpand(prk, Buffer.from('Content-Encoding: aes128gcm\0'), 16);
	const nonce = hkdfExpand(prk, Buffer.from('Content-Encoding: nonce\0'), 12);

	const header = Buffer.alloc(16 + 4 + 1 + 65);
	salt.copy(header, 0);
	header.writeUInt32BE(RECORD_SIZE, 16);
	header.writeUInt8(65, 20);
	asPublicKey.copy(header, 21);

	const padded = Buffer.concat([payload, Buffer.from([0x02])]);
	const cipher = createCipheriv('aes-128-gcm', cek, nonce);
	// RFC 8188 aes128gcm does not use the record header as AEAD additional
	// data. The reference http_ece implementation calls setAAD with nothing.
	// Passing the header here still lets our own test decrypt it, but Safari/
	// webpushd (and other conforming UA) drop every push with a decryption error.
	const ciphertext = Buffer.concat([cipher.update(padded), cipher.final()]);
	const tag = cipher.getAuthTag();
	return Buffer.concat([header, ciphertext, tag]);
}

export function buildPushRequest(
	subscription: PushSubscriptionKeys,
	payload: Buffer | string,
	options: PushRequestOptions
): { headers: Record<string, string>; body: Buffer } {
	const endpoint = new URL(subscription.endpoint);
	if (endpoint.protocol !== 'https:') throw new Error('Push endpoint must use HTTPS');
	const p256dh = Buffer.from(subscription.p256dh, 'base64url');
	const auth = Buffer.from(subscription.auth, 'base64url');
	const plaintext = Buffer.isBuffer(payload) ? payload : Buffer.from(payload, 'utf8');
	if (plaintext.length + 17 > RECORD_SIZE) throw new Error('Push payload is too large');
	const salt = randomBytes(16);
	const body = encryptPayload(plaintext, p256dh, auth, salt);
	return {
		headers: {
			Authorization: createVapidAuthorization(subscription.endpoint, options.vapid, options.now),
			'Content-Encoding': 'aes128gcm',
			'Content-Type': 'application/octet-stream',
			TTL: String(options.ttlSeconds ?? 24 * 60 * 60),
			Urgency: options.urgency ?? 'normal'
		},
		body
	};
}
