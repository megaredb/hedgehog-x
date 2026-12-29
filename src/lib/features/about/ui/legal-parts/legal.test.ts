import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { strings } from '$lib/shared/constants';
import { buildPrivacyDocument, buildTermsDocument, type LegalDocument } from './legal';

describe('buildPrivacyDocument', () => {
	it('takes the page copy from the shared privacy strings', () => {
		const doc = buildPrivacyDocument();
		assert.equal(doc.title, strings.privacy.title);
		assert.equal(doc.metaDescription, strings.privacy.metaDescription);
		assert.equal(doc.updatedAt, strings.privacy.updatedAt);
	});

	it('keeps all four privacy sections in order', () => {
		const doc = buildPrivacyDocument();
		assert.deepEqual(
			doc.sections.map((section) => section.heading),
			[
				strings.privacy.collectedHeading,
				strings.privacy.transferHeading,
				strings.privacy.retentionHeading,
				strings.privacy.contactsHeading
			]
		);
		assert.deepEqual(doc.sections[0].paragraphs, [
			strings.privacy.collectedOAuth,
			strings.privacy.collectedLocal
		]);
		assert.deepEqual(doc.sections[1].paragraphs, [strings.privacy.transferBody]);
		assert.deepEqual(doc.sections[2].paragraphs, [strings.privacy.retentionBody]);
	});

	it('keeps the contacts block as an inline link after the prefix', () => {
		const last = buildPrivacyDocument().sections.at(-1);
		assert.ok(last);
		assert.deepEqual(last.paragraphs, []);
		assert.deepEqual(last.link, {
			href: strings.privacy.contactsTelegram,
			label: strings.privacy.contactsTelegram,
			prefix: `${strings.privacy.contactsPrefix} `,
			suffix: '.'
		});
	});
});

describe('buildTermsDocument', () => {
	it('takes the page copy from the shared terms strings', () => {
		const doc = buildTermsDocument();
		assert.equal(doc.title, strings.terms.title);
		assert.equal(doc.metaDescription, strings.terms.metaDescription);
		assert.equal(doc.updatedAt, strings.terms.updatedAt);
	});

	it('keeps all four terms sections with their bodies', () => {
		assert.deepEqual(buildTermsDocument().sections, [
			{ heading: strings.terms.accountHeading, paragraphs: [strings.terms.accountBody] },
			{ heading: strings.terms.contentHeading, paragraphs: [strings.terms.contentBody] },
			{
				heading: strings.terms.subscriptionHeading,
				paragraphs: [strings.terms.subscriptionBody]
			},
			{ heading: strings.terms.liabilityHeading, paragraphs: [strings.terms.liabilityBody] }
		]);
	});
});

describe('legal document invariants', () => {
	const docs: LegalDocument[] = [buildPrivacyDocument(), buildTermsDocument()];

	it('never produces an empty heading or paragraph', () => {
		for (const doc of docs) {
			assert.ok(doc.title.trim().length > 0);
			assert.ok(doc.metaDescription.trim().length > 0);
			assert.ok(doc.sections.length > 0);
			for (const section of doc.sections) {
				assert.ok(section.heading.trim().length > 0);
				assert.ok(section.paragraphs.length > 0 || section.link, section.heading);
				for (const paragraph of section.paragraphs) {
					assert.ok(paragraph.trim().length > 0, section.heading);
				}
			}
		}
	});

	it('uses unique section headings inside each document', () => {
		for (const doc of docs) {
			const headings = doc.sections.map((section) => section.heading);
			assert.equal(new Set(headings).size, headings.length);
		}
	});
});
