import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	confirmPasskeyOnDevice,
	forgetPasskeyDeviceCredential,
	readPasskeyDeviceCredential,
	rememberPasskeyDeviceCredential,
	type PasskeyDeviceStorage
} from './passkey-device';

function memoryStorage(): PasskeyDeviceStorage {
	const values = new Map<string, string>();
	return {
		getItem: (key) => values.get(key) ?? null,
		setItem: (key, value) => void values.set(key, value),
		removeItem: (key) => void values.delete(key)
	};
}

describe('passkey device marker', () => {
	it('remembers and forgets a credential per user', () => {
		const storage = memoryStorage();
		assert.equal(readPasskeyDeviceCredential('user-a', storage), null);
		rememberPasskeyDeviceCredential('user-a', 'credential-a', storage);
		rememberPasskeyDeviceCredential('user-b', 'credential-b', storage);
		assert.equal(readPasskeyDeviceCredential('user-a', storage), 'credential-a');
		assert.equal(readPasskeyDeviceCredential('user-b', storage), 'credential-b');
		forgetPasskeyDeviceCredential('user-a', storage);
		assert.equal(readPasskeyDeviceCredential('user-a', storage), null);
		assert.equal(readPasskeyDeviceCredential('user-b', storage), 'credential-b');
	});

	it('confirms the remembered credential and clears a stale marker after deletion', () => {
		const storage = memoryStorage();
		rememberPasskeyDeviceCredential('user-a', 'credential-a', storage);
		assert.equal(
			confirmPasskeyOnDevice('user-a', [{ credentialID: 'credential-a' }], storage),
			true
		);
		assert.equal(readPasskeyDeviceCredential('user-a', storage), 'credential-a');
		assert.equal(
			confirmPasskeyOnDevice('user-a', [{ credentialID: 'credential-b' }], storage),
			false
		);
		assert.equal(readPasskeyDeviceCredential('user-a', storage), null);
	});

	it('falls back when storage is inaccessible', () => {
		assert.equal(readPasskeyDeviceCredential('user-a', null), null);
		assert.equal(confirmPasskeyOnDevice('user-a', [{ credentialID: 'x' }], null), false);
		assert.doesNotThrow(() => rememberPasskeyDeviceCredential('user-a', 'x', null));
	});
});
