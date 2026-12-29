import { strings } from '$lib/shared/constants';

export interface LegalLinkData {
	href: string;
	label: string;
	prefix?: string;
	suffix?: string;
}

export interface LegalSectionData {
	heading: string;
	paragraphs: readonly string[];
	link?: LegalLinkData;
}

export interface LegalDocument {
	title: string;
	metaDescription: string;
	updatedAt: string;
	sections: readonly LegalSectionData[];
}

/** /privacy — the same shared strings the page used before the shell extraction. */
export function buildPrivacyDocument(): LegalDocument {
	return {
		title: strings.privacy.title,
		metaDescription: strings.privacy.metaDescription,
		updatedAt: strings.privacy.updatedAt,
		sections: [
			{
				heading: strings.privacy.collectedHeading,
				paragraphs: [strings.privacy.collectedOAuth, strings.privacy.collectedLocal]
			},
			{
				heading: strings.privacy.transferHeading,
				paragraphs: [strings.privacy.transferBody]
			},
			{
				heading: strings.privacy.retentionHeading,
				paragraphs: [strings.privacy.retentionBody]
			},
			{
				heading: strings.privacy.contactsHeading,
				paragraphs: [],
				link: {
					href: strings.privacy.contactsTelegram,
					label: strings.privacy.contactsTelegram,
					prefix: `${strings.privacy.contactsPrefix} `,
					suffix: '.'
				}
			}
		]
	};
}

/** /terms — the same shared strings the page used before the shell extraction. */
export function buildTermsDocument(): LegalDocument {
	return {
		title: strings.terms.title,
		metaDescription: strings.terms.metaDescription,
		updatedAt: strings.terms.updatedAt,
		sections: [
			{ heading: strings.terms.accountHeading, paragraphs: [strings.terms.accountBody] },
			{ heading: strings.terms.contentHeading, paragraphs: [strings.terms.contentBody] },
			{
				heading: strings.terms.subscriptionHeading,
				paragraphs: [strings.terms.subscriptionBody]
			},
			{ heading: strings.terms.liabilityHeading, paragraphs: [strings.terms.liabilityBody] }
		]
	};
}
