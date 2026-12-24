const RAW_RE = /^(-?\d+):([0-9a-fA-F]{64})$/;

function crc16(bytes: Uint8Array): number {
	let crc = 0;
	for (const byte of bytes) {
		crc ^= byte << 8;
		for (let bit = 0; bit < 8; bit += 1) {
			crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
		}
	}
	return crc & 0xffff;
}

/** Convert a raw TON address (0:HEX) to the UQ… user-friendly form. */
export function toFriendlyTonAddress(value: string | null | undefined): string {
	if (!value) return '';
	const raw = RAW_RE.exec(value.trim());
	if (!raw) return value.trim();
	const workchain = Number(raw[1]);
	const hash = raw[2].match(/../g)?.map((part) => Number.parseInt(part, 16)) ?? [];
	if (hash.length !== 32) return value.trim();
	const bytes = new Uint8Array(34);
	bytes[0] = 0x51; // non-bounceable user-friendly address
	bytes[1] = workchain < 0 ? 256 + workchain : workchain;
	bytes.set(hash, 2);
	const checksum = crc16(bytes);
	const full = new Uint8Array(36);
	full.set(bytes);
	full[34] = checksum >> 8;
	full[35] = checksum & 0xff;
	let binary = '';
	for (const byte of full) binary += String.fromCharCode(byte);
	return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}
