<script lang="ts">
	import { Label } from '$lib/shared/ui/label';
	import { adminStrings } from '$lib/shared/constants';

	interface Props {
		id: string;
		value?: string | null;
		name?: string;
		label?: string;
	}

	let {
		id,
		value = 'ongoing',
		name = 'status',
		label = adminStrings.contentStatusLabel
	}: Props = $props();

	const options = [
		{ value: 'ongoing', label: adminStrings.contentStatusOngoing },
		{ value: 'completed', label: adminStrings.contentStatusCompleted },
		{ value: 'hiatus', label: adminStrings.contentStatusHiatus },
		{ value: 'dropped', label: adminStrings.contentStatusDropped }
	];
</script>

<div class="space-y-1.5">
	<Label for={id} class="text-xs">{label}</Label>
	<select
		{id}
		{name}
		defaultValue={value ?? 'ongoing'}
		class="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs shadow-xs"
	>
		{#each options as option (option.value)}
			<option value={option.value}>{option.label}</option>
		{/each}
	</select>
</div>
