<script lang="ts">
	import { Check, ListMusic } from '@lucide/svelte';
	import type { BroadcastProgramMoment } from '$lib/entities/broadcast';
	import { formatDuration } from '$lib/shared/lib/utils';
	import PickerConfirmHeader from './list-parts/PickerConfirmHeader.svelte';

	interface Props {
		moments: BroadcastProgramMoment[];
		selectedKeys: string[];
		className?: string;
		onCancel: () => void;
		onConfirm: () => void;
		onToggle: (key: string) => void;
	}

	let { moments, selectedKeys, className = '', onCancel, onConfirm, onToggle }: Props = $props();
</script>

<div class="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain p-3 {className}">
	<PickerConfirmHeader
		cancelAriaLabel="Отменить выбор моментов"
		label="Выберите моменты"
		confirmLabel={`Готово (${selectedKeys.length})`}
		confirmDisabled={selectedKeys.length === 0}
		{onCancel}
		{onConfirm}
	/>
	{#if moments.length === 0}
		<p class="py-8 text-center text-xs text-muted-foreground">Моментов пока нет</p>
	{/if}
	<div class="flex flex-col gap-1.5">
		{#each moments as moment (moment.key)}
			{@const selected = selectedKeys.includes(moment.key)}
			<button
				type="button"
				class="flex w-full items-start gap-2 rounded-xl border px-2.5 py-2 text-left transition {selected
					? 'border-primary bg-primary/10'
					: 'border-border/40 bg-background/60 hover:border-border hover:bg-muted/60'}"
				onclick={() => onToggle(moment.key)}
				aria-pressed={selected}
			>
				<ListMusic class="mt-0.5 h-4 w-4 shrink-0 text-primary" />
				<span class="min-w-0 flex-1">
					<span class="block truncate text-xs font-medium">{moment.title}</span>
					<span class="block truncate text-[10px] text-muted-foreground">
						{moment.volumeTitle ? `Том «${moment.volumeTitle}» · ` : ''}{moment.itemTitle}
					</span>
					<span class="block text-[10px] text-muted-foreground tabular-nums">
						{formatDuration(moment.programTimeSeconds)} в эфире · {formatDuration(
							moment.showAtSeconds
						)} в главе
					</span>
				</span>
				{#if selected}
					<span
						class="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
					>
						<Check class="h-2.5 w-2.5" />
					</span>
				{/if}
			</button>
		{/each}
	</div>
</div>
