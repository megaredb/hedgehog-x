<script lang="ts">
	import { isOrphanScope, type OrphanScope } from './r2-orphan';

	let {
		scope,
		disabled,
		onchange
	}: { scope: OrphanScope; disabled: boolean; onchange: (next: OrphanScope) => void } = $props();
</script>

<select
	class="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
	aria-label="Область сканирования R2"
	value={scope}
	{disabled}
	onchange={(event) => {
		const next = (event.currentTarget as HTMLSelectElement).value;
		if (isOrphanScope(next)) onchange(next);
	}}
>
	<option value="all">Все папки бакета</option>
	<option value="user_uploads">Только avatars/ и broadcasts/</option>
</select>
