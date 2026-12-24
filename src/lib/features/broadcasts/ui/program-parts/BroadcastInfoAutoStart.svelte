<script lang="ts">
	import { Switch } from '$lib/shared/ui/switch';
	import { strings } from '$lib/shared/constants';

	interface Props {
		autoStart: boolean;
		scheduledAtLabel: string;
		canManage: boolean;
		onSetAutoStart?: (enabled: boolean) => void;
	}

	let { autoStart, scheduledAtLabel, canManage, onSetAutoStart }: Props = $props();
</script>

<div class="mt-3 rounded-xl border border-border/50 bg-muted/20 p-3">
	<div class="flex items-center justify-between gap-2">
		<div class="min-w-0">
			<p class="text-xs font-medium">{strings.broadcasts.autoStartLabel}</p>
			<p class="mt-0.5 text-[10px] text-muted-foreground">
				{autoStart
					? strings.broadcasts.autoStartDescOn(scheduledAtLabel || '—')
					: strings.broadcasts.autoStartDescOff}
			</p>
		</div>
		{#if canManage && onSetAutoStart}
			<Switch
				checked={autoStart}
				onCheckedChange={onSetAutoStart}
				aria-label={strings.broadcasts.autoStartLabel}
			/>
		{:else}
			<span
				class="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground"
			>
				{autoStart ? strings.broadcasts.autoStartStatusOn : strings.broadcasts.autoStartStatusOff}
			</span>
		{/if}
	</div>
</div>
