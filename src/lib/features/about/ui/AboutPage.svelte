<script lang="ts">
	import type { AboutPageData } from '$lib/server/about-page';
	import { pageTitle } from '$lib/shared/constants';
	import { strings } from '$lib/shared/constants';
	import { Code, Award, Heart, Languages } from '@lucide/svelte';
	import PersonCard from '$lib/features/about/ui/PersonCard.svelte';
	import {
		DEFAULT_ABOUT_SECTION_ORDER,
		type SiteAboutSection,
		type SitePerson
	} from '$lib/shared/types';

	let { data }: { data: AboutPageData } = $props();
	const sectionOrder = $derived(data.page.data.sectionOrder ?? [...DEFAULT_ABOUT_SECTION_ORDER]);

	interface AboutPersonView {
		key: string;
		name: string;
		role: string | null | undefined;
		description: string | null | undefined;
		links: SitePerson['links'];
		avatar: { src: string | null; premium: boolean } | null;
	}

	function avatarFor(userId: string | null | undefined): AboutPersonView['avatar'] {
		if (!userId) return null;
		return data.avatars[userId] ?? null;
	}

	const peopleSections = $derived.by(() => {
		const sections: Record<
			SiteAboutSection,
			{
				icon: typeof Languages;
				heading: string;
				variant: 'translators' | 'developers' | 'credits';
				people: AboutPersonView[];
			}
		> = {
			translators: {
				icon: Languages,
				heading: strings.about.translatorsHeading,
				variant: 'translators',
				people: data.translators
					.filter((translator) => translator.enabled)
					.map((translator) => ({
						key: translator.id,
						name: translator.name,
						role: translator.role,
						description: translator.description,
						links: translator.links,
						avatar: avatarFor(translator.userId)
					}))
			},
			developers: {
				icon: Code,
				heading: strings.about.developersHeading,
				variant: 'developers',
				people: (data.page.data.developers ?? [])
					.filter((developer) => developer.enabled)
					.map((developer, index) => ({
						key: `${developer.name}-${index}`,
						name: developer.name,
						role: developer.role,
						description: developer.description,
						links: developer.links,
						avatar: avatarFor(developer.userId)
					}))
			},
			credits: {
				icon: Heart,
				heading: 'Благодарности',
				variant: 'credits',
				people: (data.page.data.credits ?? [])
					.filter((credit) => credit.enabled)
					.map((credit, index) => ({
						key: `${credit.name}-${index}`,
						name: credit.name,
						role: credit.role,
						description: credit.description,
						links: credit.links,
						avatar: avatarFor(credit.userId)
					}))
			}
		};

		return sectionOrder
			.map((section) => sections[section])
			.filter((section): section is NonNullable<typeof section> => Boolean(section))
			.filter((section) => section.people.length > 0);
	});
</script>

<svelte:head>
	<title>{pageTitle(data.page.title)}</title>
	<meta name="description" content={data.page.intro} />
</svelte:head>

<div class="layout-content space-y-12 py-10 md:py-16">
	<!-- Page Header -->
	<div class="mx-auto max-w-2xl space-y-4 text-center">
		<h1
			class="bg-linear-to-r from-foreground to-foreground/75 bg-clip-text text-4xl font-extrabold tracking-tight text-balance text-transparent md:text-5xl"
		>
			{data.page.title}
		</h1>
		<p class="text-md leading-relaxed text-balance text-muted-foreground md:text-lg">
			{data.page.intro}
		</p>
	</div>

	<!-- Content Creator Section -->
	{#if data.page.data.authorEnabled !== false}
		<div class="space-y-6">
			<div class="flex items-center gap-2 border-b border-border/40 pb-2">
				<Award class="h-5 w-5 text-primary" />
				<h2 class="text-xl font-bold tracking-tight text-foreground">
					{strings.about.contentAuthorHeading}
				</h2>
			</div>

			<div
				class="group relative overflow-hidden rounded-2xl border border-border/50 bg-card p-6 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-primary/20 hover:shadow-md md:p-8"
			>
				<!-- Decorative glow -->
				<div
					class="absolute -top-20 -right-20 h-40 w-40 rounded-full bg-primary/5 opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100"
				></div>

				<div
					class="relative z-10 flex flex-col items-center gap-6 text-center md:flex-row md:items-start md:text-left"
				>
					<div
						class="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border bg-secondary/80 shadow-inner transition-transform duration-300 group-hover:scale-105"
					>
						<img
							src={data.page.data.authorLogoUrl}
							alt={data.page.data.authorName}
							class="h-16 w-16 rounded-xl object-cover"
						/>
					</div>
					<div class="flex-1 space-y-3">
						<div class="flex flex-col justify-between gap-2 md:flex-row md:items-center">
							<h3 class="text-2xl font-extrabold tracking-tight text-foreground">
								{data.page.data.authorName}
							</h3>
						</div>
						<p class="text-sm leading-relaxed text-muted-foreground md:text-base">
							{data.page.content}
						</p>
					</div>
				</div>
			</div>
		</div>
	{/if}

	{#each peopleSections as section (section.variant)}
		{@const Icon = section.icon}
		<div class="space-y-6">
			<div class="flex items-center gap-2 border-b border-border/40 pb-2">
				<Icon class="h-5 w-5 text-primary" />
				<h2 class="text-xl font-bold tracking-tight text-foreground">
					{section.heading}
				</h2>
			</div>

			<div class="grid grid-cols-1 gap-6 md:grid-cols-2">
				{#each section.people as person (person.key)}
					<PersonCard
						variant={section.variant}
						name={person.name}
						role={person.role}
						description={person.description}
						links={person.links}
						avatar={person.avatar}
					/>
				{/each}
			</div>
		</div>
	{/each}

	<!-- Copyright and page footer -->
	<div
		class="flex flex-col items-center justify-between gap-4 border-t border-border/30 pt-8 text-xs text-muted-foreground/80 sm:flex-row"
	>
		<div class="flex items-center gap-1.5">
			<Heart class="h-4 w-4 animate-pulse text-destructive" />
			<span>{strings.about.madeWithLove}</span>
		</div>
		<div class="font-medium">{strings.about.copyright}</div>
	</div>
</div>
