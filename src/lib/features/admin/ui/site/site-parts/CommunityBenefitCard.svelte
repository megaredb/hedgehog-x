<script lang="ts">
	import { GripVertical, Trash2 } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import type { SiteBenefit } from '$lib/shared/types';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Switch } from '$lib/shared/ui/switch';
	import { Textarea } from '$lib/shared/ui/textarea';
	import BenefitIconSelect from './BenefitIconSelect.svelte';
	import { SITE_BENEFIT_COLORS, SITE_BENEFIT_ICONS } from './benefit-icons';

	let {
		benefit = $bindable<SiteBenefit>(),
		dragging = false,
		dropTarget = false,
		onDragStart,
		onDragOver,
		onDragEnd,
		onDrop,
		onRemove
	}: {
		benefit?: SiteBenefit;
		dragging?: boolean;
		dropTarget?: boolean;
		onDragStart: (event: DragEvent) => void;
		onDragOver: (event: DragEvent) => void;
		onDragEnd: () => void;
		onDrop: (event: DragEvent) => void;
		onRemove: () => void;
	} = $props();

	const BenefitIcon = $derived(SITE_BENEFIT_ICONS[benefit.icon] ?? SITE_BENEFIT_ICONS.sparkles);
</script>

<div
	role="listitem"
	class="flex flex-col gap-3 rounded-xl transition {dragging ? 'opacity-50' : ''} {dropTarget
		? 'ring-2 ring-primary'
		: ''}"
	ondragover={onDragOver}
	ondrop={onDrop}
>
	<div class="flex items-start justify-between gap-2">
		<div
			class="flex h-12 w-12 items-center justify-center rounded-xl shadow-xs {SITE_BENEFIT_COLORS[
				benefit.icon
			] ?? 'bg-primary/10'}"
		>
			<BenefitIcon class="h-6 w-6" />
		</div>
		<div class="flex items-center gap-1">
			<span
				class="cursor-grab rounded p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground active:cursor-grabbing"
				draggable="true"
				title={adminStrings.contentDragActionTitle}
				aria-hidden="true"
				ondragstart={onDragStart}
				ondragend={onDragEnd}
			>
				<GripVertical class="h-4 w-4" />
			</span>
			<Switch bind:checked={benefit.enabled} aria-label={adminStrings.siteShowBenefitAria} />
			<Button
				type="button"
				variant="ghost"
				size="icon"
				class="text-muted-foreground hover:text-destructive"
				onclick={(event) => {
					onRemove();
					notifyAutosave(event.currentTarget as Element);
				}}
				aria-label={adminStrings.siteDeleteBenefitAria}
			>
				<Trash2 class="h-4 w-4" />
			</Button>
		</div>
	</div>
	<Input
		bind:value={benefit.title}
		placeholder={adminStrings.siteTitleFieldLabel}
		maxlength={255}
		class="font-semibold"
	/>
	<Textarea
		bind:value={benefit.description}
		placeholder={adminStrings.siteDescPlaceholder}
		rows={2}
		maxlength={1000}
	/>
	<div>
		<BenefitIconSelect bind:value={benefit.icon} />
	</div>
</div>
