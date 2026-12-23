<script lang="ts">
	import { untrack } from 'svelte';
	import { formatDuration, parseTimecode } from '$lib/shared/lib/utils/time';
	import { Minus, Plus } from '@lucide/svelte';
	import { strings } from '$lib/shared/constants/strings';

	interface Props {
		value: number;
		onchange: (seconds: number) => void;
		min?: number;
		max?: number;
		step?: number;
		label?: string;
		id?: string;
	}

	let { value, onchange, min = 0, max = 86_400, step = 10, label, id }: Props = $props();

	let editing = $state(false);
	let draft = $state(untrack(() => formatDuration(value)));

	$effect(() => {
		const formatted = formatDuration(value);
		if (!editing) {
			draft = formatted;
		}
	});

	function clamp(seconds: number): number {
		return Math.max(min, Math.min(max, Math.round(seconds)));
	}

	function handleInput(raw: string) {
		draft = raw;
		const parsed = parseTimecode(raw);
		if (parsed === null) return;
		const next = clamp(parsed);
		if (next !== value) onchange(next);
	}

	function commit(raw: string, input?: HTMLInputElement) {
		const parsed = parseTimecode(raw);
		if (parsed === null) {
			const formatted = formatDuration(value);
			draft = formatted;
			if (input) input.value = formatted;
			return;
		}
		const next = clamp(parsed);
		const formatted = formatDuration(next);
		draft = formatted;
		if (input) input.value = formatted;
		onchange(next);
	}

	function nudge(delta: number) {
		const next = clamp(value + delta);
		editing = false;
		draft = formatDuration(next);
		onchange(next);
	}
</script>

<div class="space-y-1.5">
	{#if label}
		<label for={id} class="text-xs font-medium text-muted-foreground">{label}</label>
	{/if}
	<div class="flex items-center gap-1">
		<button
			type="button"
			class="flex h-9 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
			aria-label={strings.player.decreaseSecondsAria(step)}
			onclick={() => nudge(-step)}
		>
			<Minus class="h-3.5 w-3.5" />
		</button>
		<input
			{id}
			type="text"
			inputmode="text"
			placeholder="ч:мм:сс"
			class="h-9 min-w-0 flex-1 rounded-md border border-border bg-background px-1.5 text-center font-mono text-[13px] tabular-nums transition outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
			value={draft}
			onfocus={() => (editing = true)}
			oninput={(event) => handleInput(event.currentTarget.value)}
			onchange={(event) => commit(event.currentTarget.value, event.currentTarget)}
			onblur={(event) => {
				editing = false;
				commit(event.currentTarget.value, event.currentTarget);
			}}
			onkeydown={(event) => {
				if (event.key === 'Enter') commit(event.currentTarget.value, event.currentTarget);
			}}
		/>
		<button
			type="button"
			class="flex h-9 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
			aria-label={strings.player.increaseSecondsAria(step)}
			onclick={() => nudge(step)}
		>
			<Plus class="h-3.5 w-3.5" />
		</button>
	</div>
</div>
