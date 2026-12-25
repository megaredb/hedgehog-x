<script lang="ts">
	import { FilterSelect } from '$lib/shared/ui/select-field';
	import { isOrphanScope, type OrphanScope } from './r2-orphan';

	let {
		scope,
		disabled,
		onchange
	}: { scope: OrphanScope; disabled: boolean; onchange: (next: OrphanScope) => void } = $props();

	const scopeOptions = [
		{ value: 'all', label: 'Все папки бакета' },
		{ value: 'user_uploads', label: 'Только avatars/ и broadcasts/' }
	];
</script>

<FilterSelect
	ariaLabel="Область сканирования R2"
	value={scope}
	options={scopeOptions}
	{disabled}
	onValueChange={(value) => {
		if (isOrphanScope(value) && value !== scope) onchange(value);
	}}
/>
