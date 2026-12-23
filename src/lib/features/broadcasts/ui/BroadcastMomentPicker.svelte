<script lang="ts">
	import { Check, ListMusic, X } from '@lucide/svelte';
	import type { BroadcastProgramMoment } from '$lib/entities/broadcast';
	import { formatDuration } from '$lib/shared/lib/utils';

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
	<div class="mb-2 flex items-center justify-between gap-2">
		<button
			type="button"
			class="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
			onclick={onCancel}
			aria-label="Отменить выбор моментов"><X class="h-4 w-4" /></button
		>
		<span class="text-[10px] font-semibold text-muted-foreground">Выберите моменты</span>
		<button
			type="button"
			class="flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-[10px] font-semibold text-primary-foreground disabled:opacity-40"
			disabled={selectedKeys.length === 0}
			onclick={onConfirm}><Check class="h-3 w-3" /> Готово ({selectedKeys.length})</button
		>
	</div>
	{#if moments.length === 0}
		<p class="py-8 text-center text-xs text-muted-foreground">Моментов пока нет</p>
	{/if}
	<div class="flex flex-col gap-1.5">
		{#each moments as moment (moment.key)}
			<button
				type="button"
				class="flex w-full items-start gap-2 rounded-xl border px-2.5 py-2 text-left transition {selectedKeys.includes(
					moment.key
				)
					? 'border-primary bg-primary/10'
					: 'border-border/40 bg-background/60 hover:border-border hover:bg-muted/60'}"
				onclick={() => onToggle(moment.key)}
				aria-pressed={selectedKeys.includes(moment.key)}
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
				{#if selectedKeys.includes(moment.key)}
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
