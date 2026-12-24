import { strings } from '$lib/shared/constants';
import {
	DEFAULT_ABOUT_SECTION_ORDER,
	type SiteAboutSection,
	type SitePerson,
	type SiteSocialLink
} from '$lib/shared/types';

export type AboutPersonVariant = SiteAboutSection;

export interface AboutPersonAvatar {
	src: string | null;
	premium: boolean;
}

export interface AboutPersonView {
	key: string;
	name: string;
	role: string | null | undefined;
	description: string | null | undefined;
	links: SiteSocialLink[];
	avatar: AboutPersonAvatar | null;
}

/** Structural slice of a translator row needed by the public /about page. */
export interface AboutTranslatorSource {
	id: string;
	enabled: boolean;
	name: string;
	role?: string | null;
	description?: string | null;
	links?: SiteSocialLink[] | null;
	userId?: string | null;
}

export interface AboutPeopleSectionsInput {
	translators?: readonly AboutTranslatorSource[] | null;
	developers?: readonly SitePerson[] | null;
	credits?: readonly SitePerson[] | null;
	sectionOrder?: readonly SiteAboutSection[] | null;
	avatars?: Readonly<Record<string, AboutPersonAvatar>> | null;
}

export interface AboutPeopleSectionView {
	variant: AboutPersonVariant;
	heading: string;
	people: AboutPersonView[];
}

export const ABOUT_SECTION_HEADINGS: Record<AboutPersonVariant, string> = {
	translators: strings.about.translatorsHeading,
	developers: strings.about.developersHeading,
	credits: 'Благодарности'
};

export function isAboutSection(value: unknown): value is AboutPersonVariant {
	return value === 'translators' || value === 'developers' || value === 'credits';
}

/** `enabled` is optional on legacy saved links: only an explicit false hides a link. */
export function enabledSocialLinks(
	links: readonly SiteSocialLink[] | null | undefined
): SiteSocialLink[] {
	return (links ?? []).filter((link) => link.enabled !== false);
}

export function avatarForUser(
	avatars: Readonly<Record<string, AboutPersonAvatar>> | null | undefined,
	userId: string | null | undefined
): AboutPersonAvatar | null {
	if (!userId) return null;
	return avatars?.[userId] ?? null;
}

function developerView(
	person: SitePerson,
	index: number,
	avatars: Readonly<Record<string, AboutPersonAvatar>>
): AboutPersonView {
	return {
		key: `${person.name}-${index}`,
		name: person.name,
		role: person.role,
		description: person.description,
		links: person.links ?? [],
		avatar: avatarForUser(avatars, person.userId)
	};
}

function translatorView(
	translator: AboutTranslatorSource,
	avatars: Readonly<Record<string, AboutPersonAvatar>>
): AboutPersonView {
	return {
		key: translator.id,
		name: translator.name,
		role: translator.role,
		description: translator.description,
		links: translator.links ?? [],
		avatar: avatarForUser(avatars, translator.userId)
	};
}

/**
 * Builds the visible /about people blocks in the saved section order.
 * Disabled entries and empty sections are dropped; the author block stays first
 * and is rendered separately by AboutPage.
 */
export function buildAboutPeopleSections(
	input: AboutPeopleSectionsInput
): AboutPeopleSectionView[] {
	const avatars = input.avatars ?? {};
	const people: Record<AboutPersonVariant, AboutPersonView[]> = {
		translators: (input.translators ?? [])
			.filter((translator) => translator.enabled)
			.map((translator) => translatorView(translator, avatars)),
		developers: (input.developers ?? [])
			.filter((developer) => developer.enabled)
			.map((developer, index) => developerView(developer, index, avatars)),
		credits: (input.credits ?? [])
			.filter((credit) => credit.enabled)
			.map((credit, index) => developerView(credit, index, avatars))
	};

	return (input.sectionOrder ?? DEFAULT_ABOUT_SECTION_ORDER)
		.filter(isAboutSection)
		.map((variant) => ({
			variant,
			heading: ABOUT_SECTION_HEADINGS[variant],
			people: people[variant]
		}))
		.filter((section) => section.people.length > 0);
}
