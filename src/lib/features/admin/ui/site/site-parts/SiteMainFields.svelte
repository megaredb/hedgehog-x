<script lang="ts">
	import { Info } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Textarea } from '$lib/shared/ui/textarea';

	interface PageFields {
		title: string;
		intro: string;
		content: string;
	}

	let {
		page = $bindable<PageFields>(),
		showContent = true
	}: { page: PageFields; showContent?: boolean } = $props();
</script>

<div class="rounded-xl border bg-muted/20 p-4">
	<div class="mb-3 flex items-center gap-2">
		<Info class="h-4 w-4 text-primary" />
		<p class="text-sm font-semibold">{adminStrings.siteMainSectionTitle}</p>
	</div>
	<div class="grid gap-4 md:grid-cols-2">
		<div class="space-y-1.5 md:col-span-2">
			<Label for="site-title">{adminStrings.siteTitleFieldLabel}</Label>
			<Input id="site-title" name="title" bind:value={page.title} maxlength={255} required />
		</div>
		<div class="space-y-1.5 md:col-span-2">
			<Label for="site-intro">{adminStrings.siteIntroFieldLabel}</Label>
			<Textarea id="site-intro" name="intro" bind:value={page.intro} rows={3} maxlength={4000} />
		</div>
		{#if showContent}
			<div class="space-y-1.5 md:col-span-2">
				<Label for="site-content">{adminStrings.siteExtraTextFieldLabel}</Label>
				<Textarea
					id="site-content"
					name="content"
					bind:value={page.content}
					rows={4}
					maxlength={12000}
				/>
			</div>
		{/if}
	</div>
</div>
