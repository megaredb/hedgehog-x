<script lang="ts">
	import type { AssetSection, AssetTab } from './asset-models';

	interface Props {
		active: AssetSection;
		tabs: AssetTab[];
		onselect: (section: AssetSection) => void;
	}

	let { active, tabs, onselect }: Props = $props();
</script>

<div class="flex flex-wrap gap-1 rounded-xl border border-border/50 bg-muted/30 p-1">
	{#each tabs as tab (tab.id)}
		<button
			type="button"
			class="rounded-lg px-3 py-1.5 text-sm transition {active === tab.id
				? 'bg-card font-semibold shadow-sm'
				: 'text-muted-foreground hover:bg-card/70'}"
			onclick={() => onselect(tab.id)}
			aria-pressed={active === tab.id}>{tab.label}</button
		>
	{/each}
</div>
