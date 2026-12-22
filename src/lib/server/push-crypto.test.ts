import test from 'node:test';
import assert from 'node:assert/strict';
import {
	createDecipheriv,
	createECDH,
	createHmac,
	createPublicKey,
	randomBytes,
	verify,
	type KeyObject
} from 'node:crypto';
import { buildPushRequest, deriveVapidPublicKey, hkdf, loadVapidConfig } from './push-crypto';

function fromBase64Url(value: string): Buffer {
	return Buffer.from(value, 'base64url');
}

function hkdfExtract(salt: Buffer, ikm: Buffer): Buffer {
	return createHmac('sha256', salt).update(ikm).digest();
}

function hkdfExpand(prk: Buffer, info: Buffer, length: number): Buffer {
	const chunks: Buffer[] = [];
	let previous = Buffer.alloc(0);
	let counter = 1;
	while (Buffer.concat(chunks).length < length) {
		const hmac = createHmac('sha256', prk);
		hmac.update(previous);
		hmac.update(info);
		hmac.update(Buffer.from([counter++]));
		previous = hmac.digest();
		chunks.push(previous);
	}
	return Buffer.concat(chunks).subarray(0, length);
}

function decryptBody(
	body: Buffer,
	ua: ReturnType<typeof createECDH>,
	uaPublic: Buffer,
	auth: Buffer
) {
	const salt = body.subarray(0, 16);
	const recordSize = body.readUInt32BE(16);
	assert.equal(recordSize, 4096);
	const idLength = body.readUInt8(20);
	assert.equal(idLength, 65);
	const asPublic = body.subarray(21, 86);
	const header = body.subarray(0, 86);
	const ciphertext = body.subarray(86, body.length - 16);
	const tag = body.subarray(body.length - 16);
	const shared = ua.computeSecret(asPublic);
	const info = Buffer.concat([Buffer.from('WebPush: info'), Buffer.from([0]), uaPublic, asPublic]);
	const ikm = hkdf(auth, shared, info, 32);
	const prk = hkdfExtract(salt, ikm);
	const cek = hkdfExpand(prk, Buffer.from('Content-Encoding: aes128gcm\0'), 16);
	const nonce = hkdfExpand(prk, Buffer.from('Content-Encoding: nonce\0'), 12);
	const decipher = createDecipheriv('aes-128-gcm', cek, nonce);
	decipher.setAAD(header);
	decipher.setAuthTag(tag);
	const padded = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
	assert.equal(padded.at(-1), 2);
	return padded.subarray(0, -1);
}

test('push-crypto: VAPID config derives public key and produces valid ES256 token', () => {
	const privateBytes = randomBytes(32);
	const privateKey = privateBytes.toString('base64url');
	const publicKey = deriveVapidPublicKey(privateKey);
	assert.ok(publicKey);
	assert.equal(publicKey.length, 65);
	const vapid = loadVapidConfig(privateKey, 'mailto:push@example.test');
	assert.ok(vapid);
	const { headers } = buildPushRequest(
		{
			endpoint: 'https://push.example.test/send/abc',
			p256dh: Buffer.from(createECDH('prime256v1').generateKeys()).toString('base64url'),
			auth: randomBytes(16).toString('base64url')
		},
		Buffer.from('hello'),
		{ vapid, urgency: 'low', now: new Date('2026-01-01T00:00:00Z') }
	);
	assert.equal(headers.Urgency, 'low');
	assert.equal(headers['Content-Encoding'], 'aes128gcm');
	assert.match(headers.Authorization, /^vapid t=.+, k=/);
	const token = headers.Authorization.slice(
		'vapid t='.length,
		headers.Authorization.indexOf(', k=')
	);
	const [encodedHeader, encodedPayload, encodedSignature] = token.split('.');
	const claims = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString());
	assert.equal(claims.aud, 'https://push.example.test');
	assert.equal(claims.sub, 'mailto:push@example.test');
	assert.equal(JSON.parse(Buffer.from(encodedHeader, 'base64url').toString()).alg, 'ES256');
	const publicJwk = {
		kty: 'EC',
		crv: 'P-256',
		x: publicKey.subarray(1, 33).toString('base64url'),
		y: publicKey.subarray(33, 65).toString('base64url')
	};
	const verified = verify(
		'sha256',
		Buffer.from(encodedHeader + '.' + encodedPayload),
		{
			key: createPublicKey({ key: publicJwk, format: 'jwk' }) as KeyObject,
			dsaEncoding: 'ieee-p1363'
		},
		fromBase64Url(encodedSignature)
	);
	assert.equal(verified, true);
});

test('push-crypto: RFC8291 payload decrypts with subscription private key', () => {
	const ua = createECDH('prime256v1');
	const uaPublic = Buffer.from(ua.generateKeys());
	const auth = randomBytes(16);
	const vapid = loadVapidConfig(randomBytes(32).toString('base64url'), 'mailto:push@example.test');
	assert.ok(vapid);
	const payload = Buffer.from(JSON.stringify({ title: 'Новая глава', body: 'Книга · Том 1' }));
	const request = buildPushRequest(
		{
			endpoint: 'https://updates.push.services.mozilla.com/example',
			p256dh: uaPublic.toString('base64url'),
			auth: auth.toString('base64url')
		},
		payload,
		{ vapid }
	);
	assert.deepEqual(decryptBody(request.body, ua, uaPublic, auth), payload);
});

test('push-crypto: rejects insecure endpoints and invalid key lengths', () => {
	const vapid = loadVapidConfig(randomBytes(32).toString('base64url'), 'mailto:push@example.test');
	assert.ok(vapid);
	assert.throws(
		() =>
			buildPushRequest(
				{
					endpoint: 'http://push.example.test/send',
					p256dh: Buffer.alloc(65).toString('base64url'),
					auth: randomBytes(16).toString('base64url')
				},
				'hello',
				{ vapid }
			),
		/HTTPS/
	);
	assert.equal(loadVapidConfig('too-short', 'mailto:x@example.test'), null);
});
