<script lang="ts">
	import { untrack } from 'svelte';
	import { Minus, Plus } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { formatDuration } from '$lib/shared/lib/utils';
	import { strings } from '$lib/shared/constants';
	import { nudgeTimecodeSeconds, parseTimecodeSeconds } from '$lib/shared/ui/timecode-input-utils';

	interface Props {
		value: number;
		onchange: (seconds: number) => void;
		min?: number;
		max?: number;
		step?: number;
		label?: string;
		id?: string;
		/** Accessible name override for callers without a visible label. */
		ariaLabel?: string;
	}

	let { value, onchange, min = 0, max = 86_400, step = 10, label, id, ariaLabel }: Props = $props();

	let editing = $state(false);
	let draft = $state(untrack(() => formatDuration(value)));
	const generatedId = $props.id();
	const inputId = $derived(id ?? generatedId);
	const inputLabel = $derived(ariaLabel ?? label ?? (id ? undefined : strings.ui.timeLabel));

	$effect(() => {
		const formatted = formatDuration(value);
		if (!editing) {
			draft = formatted;
		}
	});

	function handleInput(raw: string) {
		draft = raw;
		const next = parseTimecodeSeconds(raw, min, max);
		if (next === null) return;
		if (next !== value) onchange(next);
	}

	function commit(raw: string) {
		const next = parseTimecodeSeconds(raw, min, max);
		if (next === null) {
			draft = formatDuration(value);
			return;
		}
		draft = formatDuration(next);
		if (next !== value) onchange(next);
	}

	function nudge(delta: number) {
		const next = nudgeTimecodeSeconds(value, delta, min, max);
		editing = false;
		draft = formatDuration(next);
		if (next !== value) onchange(next);
	}
</script>

<div class="space-y-1.5">
	{#if label}
		<Label for={inputId} class="text-xs text-muted-foreground">{label}</Label>
	{/if}
	<div class="flex items-center gap-1">
		<Button
			type="button"
			variant="outline"
			size="icon-sm"
			class="h-8 w-8 text-muted-foreground max-sm:h-11 max-sm:w-11"
			aria-label={strings.player.decreaseSecondsAria(step)}
			onclick={() => nudge(-step)}
		>
			<Minus class="size-3.5" />
		</Button>
		<Input
			id={inputId}
			type="text"
			inputmode="text"
			placeholder="ч:мм:сс"
			class="h-8 min-w-0 flex-1 px-1.5 text-center font-mono text-[13px] tabular-nums md:text-[13px]"
			value={draft}
			aria-label={inputLabel}
			onfocus={() => (editing = true)}
			oninput={(event) => handleInput(event.currentTarget.value)}
			onchange={(event) => commit(event.currentTarget.value)}
			onblur={(event) => {
				editing = false;
				commit(event.currentTarget.value);
			}}
			onkeydown={(event) => {
				if (event.key === 'Enter') commit(event.currentTarget.value);
			}}
		/>
		<Button
			type="button"
			variant="outline"
			size="icon-sm"
			class="h-8 w-8 text-muted-foreground max-sm:h-11 max-sm:w-11"
			aria-label={strings.player.increaseSecondsAria(step)}
			onclick={() => nudge(step)}
		>
			<Plus class="size-3.5" />
		</Button>
	</div>
</div>
