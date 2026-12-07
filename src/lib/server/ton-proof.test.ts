import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign, type KeyObject } from 'node:crypto';
import { buildTonProofDigest, verifyTonProofSignature } from './ton-proof';
import { consumeTonProofNonce, issueTonProofNonce } from './ton-proof-nonce';

function keypair(): { privateKey: KeyObject; publicKey: Buffer } {
	const { privateKey, publicKey } = generateKeyPairSync('ed25519');
	const raw = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32);
	return { privateKey, publicKey: Buffer.from(raw) };
}

const addressHash = Buffer.alloc(32, 7);
const base = {
	workchain: 0,
	addressHash,
	domain: 'dev.hedgehog-inc.one',
	timestamp: 1_800_000_000,
	payload: 'nonce-abc'
};

test('valid TON proof signature is accepted', () => {
	const { privateKey, publicKey } = keypair();
	const digest = buildTonProofDigest(base);
	const signature = sign(null, digest, privateKey);
	assert.equal(verifyTonProofSignature({ ...base, publicKey, signature }), true);
});

test('tampered payload is rejected', () => {
	const { privateKey, publicKey } = keypair();
	const signature = sign(null, buildTonProofDigest(base), privateKey);
	assert.equal(
		verifyTonProofSignature({ ...base, payload: 'nonce-evil', publicKey, signature }),
		false
	);
});

test('tampered domain is rejected', () => {
	const { privateKey, publicKey } = keypair();
	const signature = sign(null, buildTonProofDigest(base), privateKey);
	assert.equal(
		verifyTonProofSignature({ ...base, domain: 'evil.example', publicKey, signature }),
		false
	);
});

test('another wallet key is rejected', () => {
	const first = keypair();
	const second = keypair();
	const signature = sign(null, buildTonProofDigest(base), first.privateKey);
	assert.equal(verifyTonProofSignature({ ...base, publicKey: second.publicKey, signature }), false);
});

test('TON proof nonce is single-use and bound to the user', () => {
	const nonce = issueTonProofNonce('user-1');
	assert.equal(consumeTonProofNonce(nonce, 'user-1'), true);
	assert.equal(consumeTonProofNonce(nonce, 'user-1'), false);

	const other = issueTonProofNonce('user-1');
	assert.equal(consumeTonProofNonce(other, 'user-2'), false);
	assert.equal(consumeTonProofNonce(other, 'user-1'), false);
});
