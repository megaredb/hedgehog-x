<script lang="ts">
	import { Image as ImageIcon, ListMusic, Paperclip, Users } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants';
	import { BottomDrawer } from '$lib/shared/ui/drawer';
	import { subscribeCompactViewport } from '$lib/shared/lib/device';

	interface Props {
		open?: boolean;
		menuEl?: HTMLDivElement | null;
		disabled: boolean;
		onOpenUserPicker: () => void;
		onOpenIllustrationPicker: () => void;
		onOpenMomentPicker: () => void;
	}

	let {
		open = $bindable(false),
		menuEl = $bindable(null),
		disabled,
		onOpenUserPicker,
		onOpenIllustrationPicker,
		onOpenMomentPicker
	}: Props = $props();

	let compact = $state(false);

	$effect(() => {
		if (typeof window === 'undefined') return;
		return subscribeCompactViewport((next) => {
			compact = next;
			if (!next) open = false;
		});
	});

	const actions = [
		{ label: strings.broadcasts.mentionUserBtn, icon: Users, run: () => onOpenUserPicker() },
		{
			label: strings.broadcasts.attachIllustrationBtn,
			icon: ImageIcon,
			run: () => onOpenIllustrationPicker()
		},
		{ label: strings.broadcasts.attachMomentBtn, icon: ListMusic, run: () => onOpenMomentPicker() }
	];

	function choose(action: () => void) {
		open = false;
		action();
	}
</script>

<div bind:this={menuEl} class="relative shrink-0">
	<button
		type="button"
		{disabled}
		class="flex h-9 w-9 items-center justify-center rounded-md border border-input bg-transparent text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
		onclick={() => (open = !open)}
		aria-label={strings.broadcasts.attachmentsAria}
		aria-haspopup={compact ? 'dialog' : 'menu'}
		aria-expanded={open}
	>
		<Paperclip class="h-4 w-4" />
	</button>

	{#if compact}
		<BottomDrawer
			{open}
			title={strings.broadcasts.attachmentsAria}
			onCloseRequest={() => (open = false)}
			onResizeClose={() => (open = false)}
		>
			<div class="grid gap-1.5" role="menu" aria-label={strings.broadcasts.attachmentsAria}>
				{#each actions as action (action.label)}
					{@const Icon = action.icon}
					<button
						type="button"
						role="menuitem"
						class="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left text-sm hover:bg-muted"
						onclick={() => choose(action.run)}
					>
						<Icon class="size-4 shrink-0" aria-hidden="true" />
						{action.label}
					</button>
				{/each}
			</div>
		</BottomDrawer>
	{:else if open}
		<div
			class="absolute bottom-full left-0 z-50 mb-2 w-44 overflow-hidden rounded-xl border border-border/60 bg-popover p-1 text-popover-foreground shadow-xl"
			role="menu"
			aria-label={strings.broadcasts.attachmentsAria}
		>
			{#each actions as action (action.label)}
				{@const Icon = action.icon}
				<button
					type="button"
					role="menuitem"
					class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-muted"
					onclick={() => choose(action.run)}
				>
					<Icon class="h-3.5 w-3.5" aria-hidden="true" />
					{action.label}
				</button>
			{/each}
		</div>
	{/if}
</div>
