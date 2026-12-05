const RAW_RE = /^(-?\d+):([0-9a-fA-F]{64})$/;

/** Convert a friendly TON address (EQ…/UQ…) or raw address to 0:HEX. */
export function normalizeTonAddress(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const address = value.trim().replace(/\s+/g, '');
	if (!address) return null;
	const rawMatch = RAW_RE.exec(address);
	if (rawMatch) return `${Number(rawMatch[1])}:${rawMatch[2].toUpperCase()}`;
	try {
		const base64 = address.replace(/-/g, '+').replace(/_/g, '/');
		const bytes = Buffer.from(base64 + '='.repeat((4 - (base64.length % 4)) % 4), 'base64');
		if (bytes.length !== 36) return null;
		// User-friendly layout: [flags:1][workchain:int8][hash:32][crc16:2].
		const workchain = bytes.readInt8(1);
		const hash = bytes.subarray(2, 34).toString('hex').toUpperCase();
		return `${workchain}:${hash}`;
	} catch {
		return null;
	}
}
