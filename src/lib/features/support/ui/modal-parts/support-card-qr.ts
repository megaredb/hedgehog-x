import QRCode from 'qrcode';

const QUIET_ZONE = 2;
const QR_IMAGE_SIZE = 640;
const MODULE_COLOR = '#0f172a';
const FINDER_SIZE = 7;

function inFinder(x: number, y: number, size: number): boolean {
	return (
		(x < FINDER_SIZE && y < FINDER_SIZE) ||
		(x >= size - FINDER_SIZE && y < FINDER_SIZE) ||
		(x < FINDER_SIZE && y >= size - FINDER_SIZE)
	);
}

function finderMarkup(x: number, y: number): string {
	const left = x + QUIET_ZONE + 0.5;
	const top = y + QUIET_ZONE + 0.5;
	return (
		`<rect x="${left}" y="${top}" width="6" height="6" rx="1.35" fill="none" stroke="${MODULE_COLOR}" stroke-width="1"/>` +
		`<rect x="${left + 1.5}" y="${top + 1.5}" width="3" height="3" rx=".75" fill="${MODULE_COLOR}"/>`
	);
}

export function buildSupportCardQrSvg(value: string): string {
	try {
		const qrCode = QRCode.create(value, { errorCorrectionLevel: 'H' });
		const size = qrCode.modules.size;
		const data = qrCode.modules.data;
		let modules = '';
		for (let y = 0; y < size; y++) {
			for (let x = 0; x < size; x++) {
				if (data[y * size + x] && !inFinder(x, y, size)) {
					modules += `<rect x="${x + QUIET_ZONE}" y="${y + QUIET_ZONE}" width="1" height="1" rx=".5" ry=".5"/>`;
				}
			}
		}
		const finders = [
			[0, 0],
			[size - FINDER_SIZE, 0],
			[0, size - FINDER_SIZE]
		]
			.map(([x, y]) => finderMarkup(x, y))
			.join('');
		const total = size + QUIET_ZONE * 2;
		return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${QR_IMAGE_SIZE}" height="${QR_IMAGE_SIZE}" shape-rendering="geometricPrecision"><rect width="${total}" height="${total}" fill="#fff"/><g fill="${MODULE_COLOR}">${modules}</g>${finders}</svg>`;
	} catch {
		return '';
	}
}

export function buildSupportCardQrDataUrl(value: string): string {
	const svg = buildSupportCardQrSvg(value);
	return svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : '';
}
