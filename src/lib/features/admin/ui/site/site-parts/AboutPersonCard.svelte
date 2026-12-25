<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import { ChevronDown, Trash2 } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import type { SitePerson } from '$lib/shared/types';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Switch } from '$lib/shared/ui/switch';
	import { Textarea } from '$lib/shared/ui/textarea';
	import SocialLinksEditor from './SocialLinksEditor.svelte';
	import SiteDragHandle from './SiteDragHandle.svelte';
	import type { SitePersonKind } from './site-page';

	let {
		person = $bindable<SitePerson>(),
		kind,
		dragging = false,
		dropTarget = false,
		onDragStart,
		onDragOver,
		onDragEnd,
		onDrop,
		onRemove
	}: {
		person: SitePerson;
		kind: SitePersonKind;
		dragging?: boolean;
		dropTarget?: boolean;
		onDragStart: (event: DragEvent) => void;
		onDragOver: (event: DragEvent) => void;
		onDragEnd: () => void;
		onDrop: (event: DragEvent) => void;
		onRemove: () => void;
	} = $props();
</script>

<Card
	role="listitem"
	class="gap-0 p-3 transition {dragging ? 'opacity-50' : ''} {dropTarget
		? 'ring-2 ring-primary ring-offset-2'
		: ''}"
	ondragover={onDragOver}
	ondrop={onDrop}
>
	<div class="mb-2 flex items-start justify-between gap-2">
		<div
			class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-extrabold text-primary"
		>
			{person.name.charAt(0).toUpperCase() || '?'}
		</div>
		<div class="flex items-center gap-0.5">
			<SiteDragHandle {onDragStart} {onDragEnd} />
			<Switch
				bind:checked={person.enabled}
				aria-label={kind === 'developer'
					? adminStrings.siteShowDeveloperAria
					: adminStrings.siteShowCreditAria}
			/>
			<Button
				type="button"
				variant="ghost"
				size="icon-xs"
				class="text-muted-foreground hover:text-destructive"
				onclick={(event) => {
					onRemove();
					notifyAutosave(event.currentTarget as Element);
				}}
				aria-label={kind === 'developer'
					? adminStrings.siteDeleteDeveloperAria
					: adminStrings.siteDeleteCreditAria}
			>
				<Trash2 class="h-3.5 w-3.5" />
			</Button>
		</div>
	</div>
	<div class="space-y-1.5">
		<Input
			bind:value={person.name}
			placeholder={adminStrings.siteNamePlaceholder}
			aria-label={adminStrings.siteNamePlaceholder}
			maxlength={255}
			class="h-8 text-xs font-semibold"
		/>
		<Input
			bind:value={person.role}
			placeholder={adminStrings.siteRolePlaceholder}
			aria-label={adminStrings.siteRolePlaceholder}
			maxlength={120}
			class="h-8 text-xs"
		/>
	</div>
	<details class="group mt-2 rounded-lg border border-border/50 bg-muted/20 px-2 py-1.5">
		<summary
			class="flex cursor-pointer list-none items-center justify-between gap-2 text-[11px] text-muted-foreground [&::-webkit-details-marker]:hidden"
		>
			{adminStrings.sitePersonDetailsSummary}
			<ChevronDown class="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-180" />
		</summary>
		<div class="mt-2 space-y-2">
			<Input
				bind:value={person.userId}
				placeholder={adminStrings.siteUserIdOptionalPlaceholder}
				aria-label={adminStrings.siteUserIdOptionalPlaceholder}
				maxlength={255}
				class="h-8 text-xs"
			/>
			<div class="space-y-1">
				<Label class="text-[11px]">{adminStrings.siteSocialLinksLabel}</Label>
				<SocialLinksEditor bind:links={person.links} includeGithub />
			</div>
			<Textarea
				bind:value={person.description}
				placeholder={adminStrings.siteDescPlaceholder}
				rows={2}
				maxlength={2000}
				class="text-xs"
			/>
		</div>
	</details>
</Card>
