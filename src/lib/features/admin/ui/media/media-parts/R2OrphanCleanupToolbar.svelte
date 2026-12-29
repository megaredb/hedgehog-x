<script lang="ts">
	import { Loader2, Trash2 } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import R2OrphanScopeSelect from './R2OrphanScopeSelect.svelte';
	import type { OrphanScanResult, OrphanScope } from './r2-orphan';

	interface Props {
		allowScopeSwitch: boolean;
		scope: OrphanScope;
		scanning: boolean;
		cleaning: boolean;
		result: OrphanScanResult | null;
		onscopechange: (next: OrphanScope) => void;
		onscan: () => void;
		oncleanuprequest: () => void;
	}

	let {
		allowScopeSwitch,
		scope,
		scanning,
		cleaning,
		result,
		onscopechange,
		onscan,
		oncleanuprequest
	}: Props = $props();
</script>

<div class="flex flex-wrap items-center gap-2">
	{#if allowScopeSwitch}
		<R2OrphanScopeSelect {scope} disabled={scanning || cleaning} onchange={onscopechange} />
	{/if}
	<Button
		type="button"
		variant="outline"
		size="sm"
		loading={scanning || cleaning}
		disabled={scanning || cleaning}
		onclick={onscan}
	>
		{#if scanning}
			<Loader2 class="mr-1.5 h-3.5 w-3.5 animate-spin" />
		{/if}
		Найти осиротевшие
	</Button>
	{#if result && result.totalCount > 0}
		<Button
			type="button"
			variant="destructive"
			size="sm"
			loading={cleaning}
			disabled={cleaning || result.deleteAllowed === false}
			onclick={oncleanuprequest}
		>
			<Trash2 class="mr-1.5 h-3.5 w-3.5" />
			Удалить ({result.totalCount})
		</Button>
	{/if}
</div>
