<script lang="ts">
	import type { Component } from 'svelte';
	import { Switch } from '$lib/shared/ui/switch';
	import type { NotificationToggleTone } from './notificationPreferences';

	const TONE_CLASS: Record<NotificationToggleTone, string> = {
		primary: 'bg-primary/10 text-primary',
		info: 'bg-info-500/15 text-info-500',
		rose: 'bg-rose-500/15 text-rose-500',
		violet: 'bg-violet-500/15 text-violet-400',
		warning: 'bg-warning-500/15 text-warning-500',
		muted: 'bg-muted/70 text-muted-foreground'
	};

	interface Props {
		id: string;
		label: string;
		description: string;
		icon: Component<{ class?: string }>;
		tone?: NotificationToggleTone;
		iconClass?: string;
		checked: boolean;
		disabled?: boolean;
		ariaLabel: string;
		onCheckedChange: (checked: boolean) => void;
	}

	let {
		id,
		label,
		description,
		icon: Icon,
		tone = 'primary',
		iconClass = 'h-4 w-4',
		checked,
		disabled = false,
		ariaLabel,
		onCheckedChange
	}: Props = $props();
</script>

<div class="flex items-start justify-between gap-4 px-5 py-4 sm:px-6">
	<div class="flex min-w-0 items-start gap-3">
		<div
			class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg {TONE_CLASS[tone]}"
		>
			<Icon class={iconClass} />
		</div>
		<div class="min-w-0">
			<label for={id} class="text-sm font-medium">{label}</label>
			<p class="mt-0.5 text-xs leading-relaxed text-muted-foreground">{description}</p>
		</div>
	</div>
	<Switch {id} {checked} {disabled} {onCheckedChange} aria-label={ariaLabel} />
</div>
