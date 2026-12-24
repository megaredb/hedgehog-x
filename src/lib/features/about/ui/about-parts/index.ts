// Public API of the /about page parts.
export { default as AboutPageHeader } from './AboutPageHeader.svelte';
export { default as AboutSectionHeading } from './AboutSectionHeading.svelte';
export { default as AboutAuthorSection } from './AboutAuthorSection.svelte';
export { default as AboutPeopleSection } from './AboutPeopleSection.svelte';
export { default as AboutFooter } from './AboutFooter.svelte';
export {
	ABOUT_SECTION_HEADINGS,
	avatarForUser,
	buildAboutPeopleSections,
	isAboutSection,
	type AboutPeopleSectionView,
	type AboutPeopleSectionsInput,
	type AboutPersonAvatar,
	type AboutPersonVariant,
	type AboutPersonView,
	type AboutTranslatorSource
} from './aboutPeople';
