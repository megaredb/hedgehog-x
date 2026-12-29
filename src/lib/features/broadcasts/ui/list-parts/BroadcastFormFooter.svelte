<script lang="ts">
	import { Play } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';

	interface Props {
		step: number;
		editing: boolean;
		onNext: () => void;
		onBack: () => void;
		onSubmit: () => void;
	}

	let { step, editing, onNext, onBack, onSubmit }: Props = $props();
</script>

<div class="flex flex-wrap items-center justify-between gap-3">
	{#if step === 1}
		<Button href={resolve('/broadcasts')} variant="ghost" size="sm">
			{strings.common.cancel}
		</Button>
	{:else}
		<Button type="button" variant="ghost" size="sm" onclick={onBack}>
			{step === 2 ? strings.broadcasts.formBackDetails : strings.broadcasts.formBackProgram}
		</Button>
	{/if}
	{#if step < 3}
		<Button type="button" size="sm" class="gap-1.5" onclick={onNext}>
			{step === 1 ? strings.broadcasts.formNextProgram : strings.broadcasts.formNextReview}
		</Button>
	{:else}
		<Button type="button" size="sm" class="gap-1.5" onclick={onSubmit}>
			<Play class="h-4 w-4" />
			{editing ? strings.broadcasts.formSaveChanges : strings.broadcasts.formCreateShort}
		</Button>
	{/if}
</div>
