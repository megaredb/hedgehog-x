<script lang="ts">
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { Card, CardContent, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { Clapperboard, Plus, Sticker } from '@lucide/svelte';
	import AssetPackCover from './AssetPackCover.svelte';
	import type { AssetPackRow } from './asset-models';

	interface Props {
		kind: 'sticker' | 'gif';
		heading: string;
		packs: AssetPackRow[];
		activePackId: string | null;
		busy: boolean;
		emptyText: string;
		createAction: string;
		createInputId: string;
		createLabel: string;
		createPlaceholder: string;
		createInputAriaLabel: string;
		createButtonAriaLabel: string;
		onselect: (id: string) => void;
		onsubmit: (event: SubmitEvent) => void;
		telegramImportLabel?: string;
		ontelegramimport?: () => void;
	}

	let {
		kind,
		heading,
		packs,
		activePackId,
		busy,
		emptyText,
		createAction,
		createInputId,
		createLabel,
		createPlaceholder,
		createInputAriaLabel,
		createButtonAriaLabel,
		onselect,
		onsubmit,
		telegramImportLabel = '',
		ontelegramimport
	}: Props = $props();
</script>

<Card class="lg:sticky lg:top-4">
	<CardHeader>
		<CardTitle class="flex items-center gap-2 text-base">
			{#if kind === 'sticker'}<Sticker class="h-4 w-4" />{:else}<Clapperboard
					class="h-4 w-4"
				/>{/if}
			{heading}
		</CardTitle>
	</CardHeader>
	<CardContent class="space-y-3">
		<div class="space-y-1">
			{#each packs as pack (pack.id)}
				<button
					type="button"
					class="flex w-full items-center gap-2 rounded-lg border p-2 text-left transition {activePackId ===
					pack.id
						? 'border-primary bg-primary/10'
						: 'border-transparent hover:bg-muted/60'}"
					onclick={() => onselect(pack.id)}
					aria-pressed={activePackId === pack.id}
				>
					<AssetPackCover
						{kind}
						mediaUrl={pack.cover?.url ?? null}
						mediaType={pack.cover?.mediaType}
						size="sm"
					/>
					<span class="min-w-0 flex-1">
						<span class="block truncate text-xs font-medium">{pack.title}</span>
						<span class="block text-[10px] text-muted-foreground">{pack.subtitle}</span>
						{#if pack.note}
							<span class="block truncate text-[10px] text-muted-foreground">{pack.note}</span>
						{/if}
					</span>
				</button>
			{:else}
				<p class="py-3 text-xs text-muted-foreground">{emptyText}</p>
			{/each}
		</div>
		<form class="border-t border-border/50 pt-3" {onsubmit}>
			<input type="hidden" name="action" value={createAction} />
			<Label for={createInputId} class="text-[11px]">{createLabel}</Label>
			<div class="mt-1 flex gap-1.5">
				<Input
					id={createInputId}
					name="title"
					placeholder={createPlaceholder}
					required
					maxlength={120}
					aria-label={createInputAriaLabel}
				/>
				<Button
					type="submit"
					size="sm"
					loading={busy}
					disabled={busy}
					aria-label={createButtonAriaLabel}
				>
					<Plus class="h-3.5 w-3.5" />
				</Button>
			</div>
		</form>
		{#if ontelegramimport}
			<Button
				type="button"
				variant="outline"
				size="sm"
				class="w-full"
				loading={busy}
				disabled={busy}
				onclick={ontelegramimport}
			>
				{telegramImportLabel}
			</Button>
		{/if}
	</CardContent>
</Card>
