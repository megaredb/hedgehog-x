<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import { enhance } from '$app/forms';
	import { tick } from 'svelte';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { ChevronDown, Languages, Plus, Trash2 } from '@lucide/svelte';
	import { adminStrings, strings } from '$lib/shared/constants';
	import { adminToast } from '$lib/features/admin/ui/toast.svelte';
	import AdminFormSaveBar from '$lib/features/admin/ui/AdminFormSaveBar.svelte';
	import { dirtyForm, notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import { preserveScroll } from '$lib/shared/lib/utils';
	import type { SiteAboutSection } from '$lib/shared/types';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Switch } from '$lib/shared/ui/switch';
	import { Textarea } from '$lib/shared/ui/textarea';
	import SocialLinksEditor from './SocialLinksEditor.svelte';
	import SiteDragHandle from './SiteDragHandle.svelte';
	import {
		moveItem,
		orderedTranslatorList,
		syncTranslatorOrder,
		translatorDraft,
		type SiteBlockDragState,
		type SiteTranslatorFormState,
		type SiteTranslatorRow
	} from './site-page';

	let {
		translators,
		translatorForm = $bindable<SiteTranslatorFormState>(),
		blockDrag,
		sectionOrder = $bindable<SiteAboutSection[]>()
	}: {
		translators: readonly SiteTranslatorRow[];
		translatorForm: SiteTranslatorFormState;
		blockDrag: SiteBlockDragState;
		sectionOrder: SiteAboutSection[];
	} = $props();

	let translatorOrderForm = $state<HTMLFormElement | null>(null);
	let translatorOrderPayload = $state('[]');
	let translatorOrderPending = $state(false);
	let translatorOrderPrevious = $state<string[] | null>(null);
	let translatorDragIndex = $state<number | null>(null);
	let translatorDropIndex = $state<number | null>(null);

	const orderedTranslators = $derived(orderedTranslatorList(translators, translatorForm.order));

	$effect(() => {
		for (const translator of translators) {
			if (!(translator.id in translatorForm.drafts))
				translatorForm.drafts[translator.id] = translatorDraft(translator);
			if (!(translator.id in translatorForm.links))
				translatorForm.links[translator.id] = structuredClone(translator.links);
			if (!(translator.id in translatorForm.enabled))
				translatorForm.enabled[translator.id] = translator.enabled;
		}
		const next = syncTranslatorOrder(
			translatorForm.order,
			translators.map((translator) => translator.id)
		);
		if (next !== translatorForm.order) translatorForm.order = next;
	});

	function startBlockDrag(event: DragEvent) {
		blockDrag.key = 'translators';
		blockDrag.over = null;
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = 'move';
			event.dataTransfer.setData('text/plain', 'translators');
		}
	}

	function overBlock(event: DragEvent) {
		if (!blockDrag.key || blockDrag.key === 'translators') return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
		blockDrag.over = 'translators';
	}

	function endBlockDrag() {
		blockDrag.key = null;
		blockDrag.over = null;
	}

	function dropBlock(event: DragEvent) {
		if (!blockDrag.key) return;
		event.preventDefault();
		const fromKey = blockDrag.key;
		endBlockDrag();
		if (fromKey === 'translators') return;
		const fromIndex = sectionOrder.indexOf(fromKey);
		const toIndex = sectionOrder.indexOf('translators');
		if (fromIndex === -1 || toIndex === -1) return;
		sectionOrder = moveItem(sectionOrder, fromIndex, toIndex);
		notifyAutosave(event.currentTarget as Element);
	}

	function startTranslatorDrag(event: DragEvent, index: number) {
		if (translatorOrderPending) {
			event.preventDefault();
			return;
		}
		translatorDragIndex = index;
		translatorDropIndex = null;
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = 'move';
			event.dataTransfer.setData('text/plain', String(index));
		}
	}

	function overTranslatorCard(event: DragEvent, index: number) {
		if (translatorDragIndex === null) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
		translatorDropIndex = index;
	}

	function endTranslatorDrag() {
		translatorDragIndex = null;
		translatorDropIndex = null;
	}

	function dropTranslatorCard(event: DragEvent, index: number) {
		event.preventDefault();
		const from = translatorDragIndex;
		endTranslatorDrag();
		if (from === null || from === index || translatorOrderPending) return;
		const ids = orderedTranslators.map((translator) => translator.id);
		const moved = moveItem(ids, from, index);
		if (moved.length === 0) return;
		translatorOrderPrevious = [...translatorForm.order];
		translatorForm.order = moved;
		translatorOrderPayload = JSON.stringify(moved);
		translatorOrderPending = true;
		void tick().then(() => {
			if (translatorOrderForm) translatorOrderForm.requestSubmit();
			else {
				translatorOrderPending = false;
				translatorOrderPrevious = null;
			}
		});
	}

	const reorderTranslatorsEnhance: SubmitFunction = () => {
		return async ({ result, update }) => {
			translatorOrderPending = false;
			if (result.type === 'success') {
				translatorOrderPrevious = null;
				adminToast.success(adminStrings.siteTranslatorOrderSaved);
			} else {
				if (translatorOrderPrevious) translatorForm.order = [...translatorOrderPrevious];
				translatorOrderPrevious = null;
				const failure =
					result.type === 'failure' ? (result.data as { error?: string } | undefined) : undefined;
				adminToast.error(failure?.error ?? adminStrings.siteTranslatorOrderError);
			}
			await update({ reset: false, invalidateAll: false });
		};
	};
</script>

<section
	class="rounded-2xl border border-border/60 bg-muted/20 p-4 transition {blockDrag.key ===
	'translators'
		? 'opacity-60'
		: ''} {blockDrag.over === 'translators' && blockDrag.key && blockDrag.key !== 'translators'
		? 'ring-2 ring-primary ring-offset-2'
		: ''}"
	aria-label={adminStrings.siteTranslatorsTitle}
	style:order={sectionOrder.indexOf('translators') + 1}
	ondragover={overBlock}
	ondrop={dropBlock}
>
	<div class="mb-3 flex flex-wrap items-center justify-between gap-3">
		<div class="flex min-w-0 items-center gap-2">
			<SiteDragHandle onDragStart={startBlockDrag} onDragEnd={endBlockDrag} />
			<div>
				<h2 class="flex items-center gap-1.5 text-sm font-semibold">
					<Languages class="h-4 w-4 text-primary" />
					{adminStrings.siteTranslatorsTitle}
				</h2>
				<p class="text-xs text-muted-foreground">
					{adminStrings.siteTranslatorsDesc}
				</p>
			</div>
		</div>
		<Button
			size="sm"
			variant="outline"
			class="gap-1.5"
			onclick={() => (translatorForm.newOpen = !translatorForm.newOpen)}
		>
			<Plus class="h-4 w-4" />
			{translatorForm.newOpen ? adminStrings.siteCollapseBtn : adminStrings.siteAddTranslatorBtn}
		</Button>
	</div>
	{#if translatorForm.newOpen}
		<form
			method="POST"
			action="?/addTranslator"
			use:enhance
			class="mb-4 grid gap-3 rounded-xl border bg-card p-4 md:grid-cols-2"
		>
			<div class="space-y-1.5">
				<Label for="translator-name">{adminStrings.siteNamePlaceholder}</Label>
				<Input
					id="translator-name"
					name="name"
					placeholder={adminStrings.siteTranslatorNamePlaceholder}
					maxlength={255}
					required
				/>
			</div>
			<div class="space-y-1.5">
				<Label for="translator-role">{adminStrings.siteRolePlaceholder}</Label>
				<Input
					id="translator-role"
					name="role"
					placeholder={adminStrings.siteTranslatorRolePlaceholder}
					maxlength={120}
				/>
			</div>
			<div class="space-y-1.5">
				<Label for="translator-user-id">{adminStrings.siteUserIdLabel}</Label>
				<Input
					id="translator-user-id"
					name="userId"
					placeholder={adminStrings.siteOptionalPlaceholder}
					maxlength={255}
				/>
			</div>
			<input type="hidden" name="links" value={JSON.stringify(translatorForm.newLinks)} />
			<input type="hidden" name="enabled" value={String(translatorForm.newEnabled)} />
			<label class="flex items-center gap-2 text-xs text-muted-foreground md:col-span-2">
				{adminStrings.siteShowTranslatorAria}
				<Switch
					bind:checked={translatorForm.newEnabled}
					aria-label={adminStrings.siteShowTranslatorAria}
				/>
			</label>
			<div class="space-y-1.5 md:col-span-2">
				<Label>{adminStrings.siteSocialLinksLabel}</Label>
				<SocialLinksEditor bind:links={translatorForm.newLinks} />
			</div>
			<div class="space-y-1.5 md:col-span-2">
				<Label for="translator-description">{adminStrings.siteDescPlaceholder}</Label>
				<Textarea id="translator-description" name="description" rows={2} maxlength={2000} />
			</div>
			<div class="md:col-span-2">
				<Button type="submit" size="sm" class="gap-1.5">{strings.common.save}</Button>
			</div>
		</form>
	{/if}

	{#if translators.length === 0}
		<p class="rounded-xl border border-dashed p-4 text-xs text-muted-foreground">
			{adminStrings.siteNoTranslators}
		</p>
	{:else}
		<div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" role="list">
			{#each orderedTranslators as translator, index (translator.id)}
				{@const draft = translatorForm.drafts[translator.id]}
				<Card
					role="listitem"
					class="gap-0 p-3 transition {translatorDragIndex === index
						? 'opacity-50'
						: ''} {translatorDropIndex === index && translatorDragIndex !== null
						? 'ring-2 ring-primary ring-offset-2'
						: ''}"
					ondragover={(event) => overTranslatorCard(event, index)}
					ondrop={(event) => dropTranslatorCard(event, index)}
				>
					<form
						id="translator-update-{translator.id}"
						method="POST"
						action="?/updateTranslator"
						use:enhance={() => {
							translatorForm.pending[translator.id] = true;
							return async ({ update, result }) => {
								await preserveScroll(() => update({ reset: false, invalidateAll: false }));
								translatorForm.pending[translator.id] = false;
								if (result.type === 'success') {
									translatorForm.dirty[translator.id] = false;
									translatorForm.saved[translator.id] = true;
								}
							};
						}}
						use:dirtyForm={{
							onDirtyChange: (v) => {
								translatorForm.dirty[translator.id] = v;
								if (v) translatorForm.saved[translator.id] = false;
							}
						}}
					>
						<input type="hidden" name="id" value={translator.id} />
						<div class="mb-2 flex items-start justify-between gap-2">
							<div
								class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-extrabold text-primary"
							>
								{(draft?.name || translator.name).charAt(0).toUpperCase() || '?'}
							</div>
							<div class="flex items-center gap-0.5">
								<SiteDragHandle
									onDragStart={(event) => startTranslatorDrag(event, index)}
									onDragEnd={endTranslatorDrag}
								/>
								<Switch
									bind:checked={translatorForm.enabled[translator.id]}
									aria-label={adminStrings.siteShowTranslatorAria}
								/>
								<Button
									type="submit"
									form="translator-delete-{translator.id}"
									variant="ghost"
									size="icon-xs"
									class="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
									title={adminStrings.siteDeleteTranslatorTitle}
									aria-label={adminStrings.siteDeleteTranslatorTitle}
								>
									<Trash2 class="h-3.5 w-3.5" />
								</Button>
							</div>
						</div>
						<div class="space-y-1.5">
							<Input
								id="edit-name-{translator.id}"
								name="name"
								bind:value={translatorForm.drafts[translator.id].name}
								placeholder={adminStrings.siteNamePlaceholder}
								aria-label={adminStrings.siteNamePlaceholder}
								maxlength={255}
								required
								class="h-8 text-xs font-semibold"
							/>
							<Input
								id="edit-role-{translator.id}"
								name="role"
								bind:value={translatorForm.drafts[translator.id].role}
								placeholder={adminStrings.siteRolePlaceholder}
								aria-label={adminStrings.siteRolePlaceholder}
								maxlength={120}
								class="h-8 text-xs"
							/>
						</div>
						<input
							type="hidden"
							name="links"
							value={JSON.stringify(translatorForm.links[translator.id] ?? [])}
						/>
						<input
							type="hidden"
							name="enabled"
							value={String(translatorForm.enabled[translator.id] ?? true)}
						/>
						<details class="group mt-2 rounded-lg border border-border/50 bg-muted/20 px-2 py-1.5">
							<summary
								class="flex cursor-pointer list-none items-center justify-between gap-2 text-[11px] text-muted-foreground [&::-webkit-details-marker]:hidden"
							>
								{adminStrings.siteTranslatorDetailsSummary}
								<ChevronDown
									class="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-180"
								/>
							</summary>
							<div class="mt-2 space-y-2">
								<div class="space-y-1">
									<Label for="edit-user-{translator.id}" class="text-[11px]"
										>{adminStrings.siteUserIdLabel}</Label
									>
									<Input
										id="edit-user-{translator.id}"
										name="userId"
										bind:value={translatorForm.drafts[translator.id].userId}
										placeholder={adminStrings.siteOptionalPlaceholder}
										maxlength={255}
										class="h-8 text-xs"
									/>
								</div>
								<div class="space-y-1">
									<Label class="text-[11px]">{adminStrings.siteSocialLinksLabel}</Label>
									<SocialLinksEditor bind:links={translatorForm.links[translator.id]} />
								</div>
								<div class="space-y-1">
									<Label for="edit-description-{translator.id}" class="text-[11px]"
										>{adminStrings.siteDescPlaceholder}</Label
									>
									<Textarea
										id="edit-description-{translator.id}"
										name="description"
										bind:value={translatorForm.drafts[translator.id].description}
										rows={2}
										maxlength={2000}
										class="text-xs"
									/>
								</div>
							</div>
						</details>
						<div class="mt-2">
							<AdminFormSaveBar
								dirty={Boolean(translatorForm.dirty[translator.id])}
								pending={Boolean(translatorForm.pending[translator.id])}
								justSaved={Boolean(translatorForm.saved[translator.id])}
								hideWhenClean
							/>
						</div>
					</form>
					<form
						id="translator-delete-{translator.id}"
						method="POST"
						action="?/deleteTranslator"
						use:enhance
						class="hidden"
					>
						<input type="hidden" name="id" value={translator.id} />
					</form>
				</Card>
			{/each}
		</div>
	{/if}
	<form
		bind:this={translatorOrderForm}
		method="POST"
		action="?/reorderTranslators"
		use:enhance={reorderTranslatorsEnhance}
		class="hidden"
	>
		<input type="hidden" name="order" value={translatorOrderPayload} />
	</form>
</section>
