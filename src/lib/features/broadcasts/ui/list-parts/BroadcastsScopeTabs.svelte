<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import type { BroadcastScope, BroadcastScopeOption } from './broadcast-list';

	interface Props {
		options: BroadcastScopeOption[];
		value: BroadcastScope;
		onChange: (scope: BroadcastScope) => void;
	}

	let { options, value, onChange }: Props = $props();
</script>

<div
	class="flex w-full max-w-full items-center gap-1 overflow-x-auto rounded-xl border bg-muted/30 p-1 sm:w-fit sm:flex-wrap sm:overflow-visible"
	role="group"
	aria-label={strings.broadcasts.scopeGroupAria}
>
	{#each options as option (option.key)}
		<button
			type="button"
			class="h-9 shrink-0 rounded-lg px-2 text-xs font-medium whitespace-nowrap transition sm:px-3 {value ===
			option.key
				? 'bg-background text-foreground shadow-sm'
				: 'text-muted-foreground hover:text-foreground'}"
			onclick={() => onChange(option.key)}
			aria-pressed={value === option.key}
		>
			{option.label}
			<span class="ml-1 text-xs text-muted-foreground">{option.count}</span>
		</button>
	{/each}
</div>
