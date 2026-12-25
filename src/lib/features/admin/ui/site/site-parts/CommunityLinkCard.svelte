<script lang="ts">
	import { Card } from '$lib/shared/ui/card';
	import { GripVertical, Trash2 } from '@lucide/svelte';
	import { adminStrings } from '$lib/shared/constants';
	import { notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import type { SiteLink } from '$lib/shared/types';
	import { SocialIcon } from '$lib/shared/ui/common';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Switch } from '$lib/shared/ui/switch';
	import { Textarea } from '$lib/shared/ui/textarea';
	import SocialIconSelect from './SocialIconSelect.svelte';

	let {
		link = $bindable<SiteLink>(),
		dragging = false,
		dropTarget = false,
		onDragStart,
		onDragOver,
		onDragEnd,
		onDrop,
		onRemove
	}: {
		link?: SiteLink;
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
	class="gap-0 p-5 transition {dragging ? 'opacity-50' : ''} {dropTarget
		? 'ring-2 ring-primary'
		: ''}"
	ondragover={onDragOver}
	ondrop={onDrop}
>
	<div class="mb-3 flex items-start justify-between gap-3">
		<div
			class="flex h-11 w-11 items-center justify-center rounded-xl border border-border/60 bg-background shadow-sm"
		>
			<SocialIcon type={link.icon} size={22} />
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
			<Switch bind:checked={link.enabled} aria-label={adminStrings.siteShowLinkAria} />
			<Button
				type="button"
				variant="ghost"
				size="icon"
				class="text-muted-foreground hover:text-destructive"
				onclick={(event) => {
					onRemove();
					notifyAutosave(event.currentTarget as Element);
				}}
				aria-label={adminStrings.siteDeleteLinkAria}
			>
				<Trash2 class="h-4 w-4" />
			</Button>
		</div>
	</div>
	<Input
		bind:value={link.title}
		placeholder={adminStrings.siteTitlePlaceholder}
		maxlength={255}
		class="font-semibold"
	/>
	<Input
		bind:value={link.url}
		placeholder="https://..."
		maxlength={1024}
		class="mt-2 font-mono text-xs"
	/>
	<Textarea
		bind:value={link.description}
		placeholder={adminStrings.siteDescPlaceholder}
		rows={2}
		maxlength={1000}
		class="mt-2"
	/>
	<div class="mt-2">
		<SocialIconSelect
			bind:value={link.icon}
			types={['vk', 'telegram', 'discord', 'boosty', 'website']}
		/>
	</div>
</Card>
