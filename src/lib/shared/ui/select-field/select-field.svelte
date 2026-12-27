<script lang="ts">
	import * as Select from '$lib/shared/ui/select';
	import { BottomDrawer } from '$lib/shared/ui/drawer';
	import { cn } from '$lib/shared/lib/cn';
	import { subscribeCompactViewport } from '$lib/shared/lib/device';
	import { Check } from '@lucide/svelte';
	import type { SelectFieldProps } from './types';

	import type { SelectFieldOption } from './types';

	let {
		icon: Icon,
		options = [],
		groups = [],
		value = $bindable(''),
		placeholder,
		id,
		name,
		required = false,
		disabled = false,
		ariaLabel,
		ariaLabelledby,
		width = 'auto',
		drawerClass,
		drawerOverlayClass,
		onValueChange
	}: SelectFieldProps = $props();

	let compact = $state(false);
	let mobileOpen = $state(false);

	$effect(() => {
		if (typeof window === 'undefined') return;
		return subscribeCompactViewport((next) => {
			compact = next;
			if (!next) mobileOpen = false;
		});
	});

	function choose(next: string) {
		value = next;
		onValueChange?.(next);
		mobileOpen = false;
	}

	const allOptions = $derived([...options, ...groups.flatMap((group) => group.options)]);
	const selectedLabel = $derived(
		allOptions.find((option) => option.value === value)?.label ?? placeholder ?? ''
	);
</script>

{#snippet optionButton(option: SelectFieldOption)}
	<button
		type="button"
		disabled={option.disabled}
		aria-pressed={option.value === value}
		class={cn(
			'flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left text-sm font-medium transition',
			option.value === value ? 'bg-primary/10 text-primary' : 'text-foreground hover:bg-muted/60',
			'disabled:pointer-events-none disabled:opacity-50'
		)}
		onclick={() => choose(option.value)}
	>
		<span class="min-w-0 flex-1">{option.label}</span>
		{#if option.value === value}<Check class="size-4 shrink-0" aria-hidden="true" />{/if}
	</button>
{/snippet}

{#if compact}
	<button
		{id}
		type="button"
		{disabled}
		aria-label={ariaLabel}
		aria-labelledby={ariaLabelledby}
		aria-haspopup="dialog"
		aria-expanded={mobileOpen}
		class={cn(
			'flex items-center rounded-full border-0 bg-background px-3.5 py-1.5 text-sm font-medium text-foreground shadow-none ring-1 ring-border/70 transition-colors',
			'hover:bg-muted/40 hover:ring-primary/40 focus-visible:ring-2 focus-visible:ring-ring',
			'disabled:pointer-events-none disabled:opacity-50 [&_svg]:opacity-60',
			width === 'full' ? 'w-full' : 'w-auto min-w-40'
		)}
		onclick={() => (mobileOpen = true)}
	>
		<span class="flex min-w-0 items-center gap-1.5">
			<Icon class="size-4 shrink-0" aria-hidden="true" />
			<span class="truncate">{selectedLabel}</span>
		</span>
	</button>
	{#if name}<input type="hidden" {name} {value} {required} />{/if}

	<BottomDrawer
		class={drawerClass}
		overlayClass={drawerOverlayClass ?? 'z-[129]'}
		open={mobileOpen}
		title={ariaLabel ?? selectedLabel ?? ''}
		onCloseRequest={() => (mobileOpen = false)}
		onResizeClose={() => (mobileOpen = false)}
	>
		<div class="grid gap-1" role="group" aria-label={ariaLabel}>
			{#each groups as group (group.label)}
				<p class="px-3 pt-3 pb-1 text-xs font-semibold text-muted-foreground">{group.label}</p>
				{#each group.options as option (option.value)}
					{@render optionButton(option)}
				{/each}
			{/each}
			{#each options as option (option.value)}
				{@render optionButton(option)}
			{/each}
		</div>
	</BottomDrawer>
{:else}
	<Select.Root type="single" bind:value {name} {required} {disabled} {onValueChange}>
		<Select.Trigger
			{id}
			{disabled}
			size="default"
			aria-label={ariaLabel}
			aria-labelledby={ariaLabelledby}
			class={cn(
				'rounded-full border-0 bg-background px-3.5 py-1.5 text-sm font-medium text-foreground shadow-none ring-1 ring-border/70 transition-colors',
				'hover:bg-muted/40 hover:ring-primary/40 focus-visible:ring-2 focus-visible:ring-ring',
				'disabled:pointer-events-none disabled:opacity-50 [&_svg]:text-current [&_svg]:opacity-60',
				width === 'full' ? 'w-full' : 'w-auto min-w-40'
			)}
		>
			<span class="flex min-w-0 items-center gap-1.5">
				<Icon class="size-4 shrink-0" aria-hidden="true" />
				<span class="truncate">{selectedLabel}</span>
			</span>
		</Select.Trigger>
		<Select.Content>
			{#each groups as group (group.label)}
				<Select.Group>
					<Select.GroupHeading>{group.label}</Select.GroupHeading>
					{#each group.options as option (option.value)}
						<Select.Item value={option.value} label={option.label} disabled={option.disabled} />
					{/each}
				</Select.Group>
			{/each}
			{#each options as option (option.value)}
				<Select.Item value={option.value} label={option.label} disabled={option.disabled} />
			{/each}
		</Select.Content>
	</Select.Root>
{/if}
