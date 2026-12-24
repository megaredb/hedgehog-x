<script lang="ts">
	import { strings } from '$lib/shared/constants';
	import type { PickerChapter } from '../chapter-picker-search';
	import { formatPickerDuration } from './picker-format';

	interface Props {
		chapter: PickerChapter;
		selectedVersionId: string;
		onSelect: (versionId: string) => void;
	}

	let { chapter, selectedVersionId, onSelect }: Props = $props();
	const versions = $derived(chapter.versions);
	const isActive = (versionId: string) => selectedVersionId === versionId;
</script>

<div class="mt-3 border-t border-border/50 pt-2">
	<p class="text-[11px] font-semibold text-muted-foreground">
		{strings.broadcasts.voiceVersionHeading}
	</p>
	<div class="mt-1.5 flex flex-wrap gap-1.5">
		<button
			type="button"
			class="rounded-lg border px-2 py-1 text-[11px] transition {isActive('default')
				? 'border-primary bg-primary/10 text-foreground'
				: 'border-border text-muted-foreground hover:border-primary/50'}"
			aria-pressed={isActive('default')}
			onclick={() => onSelect('default')}
		>
			{strings.broadcasts.originalVersion} · {formatPickerDuration(chapter.durationSeconds)}
		</button>
		{#each versions as version (version.versionId)}
			<button
				type="button"
				class="rounded-lg border px-2 py-1 text-[11px] transition {isActive(version.versionId)
					? 'border-primary bg-primary/10 text-foreground'
					: 'border-border text-muted-foreground hover:border-primary/50'}"
				aria-pressed={isActive(version.versionId)}
				onclick={() => onSelect(version.versionId)}
			>
				{version.label}: {version.title} · {formatPickerDuration(version.durationSeconds)}
			</button>
		{/each}
	</div>
</div>
