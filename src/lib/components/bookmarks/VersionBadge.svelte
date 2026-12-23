<script lang="ts">
	import { strings } from '$lib/constants/strings';

	interface Props {
		versionId?: string | null;
		hasMultipleVersions?: boolean;
		class?: string;
	}

	let { versionId, hasMultipleVersions = false, class: className = '' }: Props = $props();

	const normalizedVersionId = $derived(versionId ?? 'default');
	const isDefault = $derived(normalizedVersionId === 'default');
	const visible = $derived(!isDefault || hasMultipleVersions);
</script>

{#if visible}
	<span
		class="inline-flex rounded-md border px-2 py-0.5 font-semibold {isDefault
			? 'border-primary/30 bg-primary/10 text-primary'
			: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'} {className}"
	>
		{isDefault ? strings.books.newVersionLabel : strings.books.oldVersionLabel}
	</span>
{/if}
