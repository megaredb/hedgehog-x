<script lang="ts">
	import { Label } from '$lib/shared/ui/label';
	import { SettingSelect } from '$lib/shared/ui/select-field';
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
	<SettingSelect width="full" {id} {name} value={value ?? 'ongoing'} {options} />
</div>
