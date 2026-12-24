<script lang="ts">
	import { strings } from '$lib/shared/constants';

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
			: 'border-warning-500/40 bg-warning-500/10 text-warning-700 dark:text-warning-300'} {className}"
	>
		{isDefault ? strings.books.newVersionLabel : strings.books.oldVersionLabel}
	</span>
{/if}
