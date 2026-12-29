import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildSupportCardQrDataUrl, buildSupportCardQrSvg } from './support-card-qr';

const PREFIX = 'data:image/svg+xml;charset=utf-8,';

describe('buildSupportCardQrSvg', () => {
	it('renders a rounded-module QR SVG with three custom finders', () => {
		const svg = buildSupportCardQrSvg('https://example.test/support');
		assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 \d+ \d+"/);
		assert.match(svg, /width="640" height="640" shape-rendering="geometricPrecision"/);
		assert.match(svg, /<rect width="\d+" height="\d+" fill="#fff"\/>/);
		assert.equal(svg.match(/rx="1\.35"/g)?.length, 3);
		assert.ok(svg.includes('<g fill="#0f172a">'));
		assert.ok(svg.length > 1000);
	});

	it('is deterministic', () => {
		assert.equal(buildSupportCardQrSvg('same'), buildSupportCardQrSvg('same'));
		assert.notEqual(buildSupportCardQrSvg('same'), buildSupportCardQrSvg('other'));
	});

	it('returns an empty string when the value cannot be encoded', () => {
		assert.equal(buildSupportCardQrSvg(''), '');
	});
});

describe('buildSupportCardQrDataUrl', () => {
	it('encodes the SVG as a data URL', () => {
		const url = buildSupportCardQrDataUrl('https://example.test/support');
		assert.ok(url.startsWith(PREFIX));
		const svg = decodeURIComponent(url.slice(PREFIX.length));
		assert.equal(svg, buildSupportCardQrSvg('https://example.test/support'));
	});

	it('returns an empty string for an empty value', () => {
		assert.equal(buildSupportCardQrDataUrl(''), '');
	});
});
