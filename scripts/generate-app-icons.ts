import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const assets = path.join(root, 'assets', 'appstore-images');
const staticDir = path.join(root, 'static');

const IOS_ICON = path.join(assets, 'ios', '1024.png');
const ANDROID_ICON = path.join(assets, 'android', 'launchericon-512x512.png');
const WINDOWS_TILE = path.join(assets, 'windows', 'Square150x150Logo.scale-100.png');
const THEME_BACKGROUND = '#09090b';

async function outputPng(
	source: string,
	filename: string,
	size: number,
	options: { fit?: 'cover' | 'contain' } = {}
) {
	const target = path.join(staticDir, filename);
	await sharp(source)
		.resize(size, size, { fit: options.fit ?? 'cover', position: 'centre' })
		.png({ compressionLevel: 9, palette: true, quality: 90 })
		.toFile(target);
	return target;
}

function buildIco(images: Array<{ size: number; data: Buffer }>): Buffer {
	const header = Buffer.alloc(6);
	header.writeUInt16LE(0, 0);
	header.writeUInt16LE(1, 2);
	header.writeUInt16LE(images.length, 4);

	const entries: Buffer[] = [];
	let offset = 6 + images.length * 16;
	for (const image of images) {
		const entry = Buffer.alloc(16);
		entry.writeUInt8(image.size >= 256 ? 0 : image.size, 0);
		entry.writeUInt8(image.size >= 256 ? 0 : image.size, 1);
		entry.writeUInt8(0, 2);
		entry.writeUInt8(0, 3);
		entry.writeUInt16LE(1, 4);
		entry.writeUInt16LE(32, 6);
		entry.writeUInt32LE(image.data.length, 8);
		entry.writeUInt32LE(offset, 12);
		offset += image.data.length;
		entries.push(entry);
	}

	return Buffer.concat([header, ...entries, ...images.map((image) => image.data)]);
}

await mkdir(staticDir, { recursive: true });

await Promise.all([
	outputPng(IOS_ICON, 'pwa-64x64.png', 64),
	outputPng(IOS_ICON, 'pwa-192x192.png', 192),
	outputPng(IOS_ICON, 'pwa-512x512.png', 512),
	outputPng(IOS_ICON, 'apple-touch-icon-180x180.png', 180),
	outputPng(WINDOWS_TILE, 'mstile-150x150.png', 150),
	outputPng(IOS_ICON, 'favicon-16x16.png', 16),
	outputPng(IOS_ICON, 'favicon-32x32.png', 32)
]);

const androidIcon = await sharp(ANDROID_ICON).resize(400, 400, { fit: 'cover' }).png().toBuffer();
await sharp({
	create: {
		width: 512,
		height: 512,
		channels: 4,
		background: THEME_BACKGROUND
	}
})
	.composite([{ input: androidIcon, left: 56, top: 56 }])
	.png({ compressionLevel: 9, palette: true, quality: 90 })
	.toFile(path.join(staticDir, 'maskable-icon-512x512.png'));

const faviconSizes = [16, 32, 48];
const faviconImages = await Promise.all(
	faviconSizes.map(async (size) => ({
		size,
		data: await sharp(IOS_ICON)
			.resize(size, size, { fit: 'cover', position: 'centre' })
			.png({ compressionLevel: 9, palette: true, quality: 90 })
			.toBuffer()
	}))
);
await writeFile(path.join(staticDir, 'favicon.ico'), buildIco(faviconImages));

console.log('Generated app icons in static/.');
