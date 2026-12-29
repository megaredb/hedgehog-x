<script lang="ts">
	import type { BroadcastPlaylistItem, BroadcastTimelineSegment } from '$lib/entities/broadcast';
	import { getBroadcastProgramListenProgress } from '$lib/entities/broadcast';
	import { strings } from '$lib/shared/constants';
	import { BroadcastProgramPanel } from '$lib/widgets/broadcast-program-panel';
	import BroadcastProgramSummary from '$lib/features/broadcasts/ui/program-parts/BroadcastProgramSummary.svelte';
	import type { PickerBook } from '$lib/features/broadcasts/ui/chapter-picker-search';

	interface Props {
		kind: string;
		listeners: number;
		programItems?: BroadcastPlaylistItem[];
		programSegments?: BroadcastTimelineSegment[];
		programLibrary?: PickerBook[];
		programCanEdit?: boolean;
		programCurrentItemId?: string | null;
		programDurationSeconds?: number;
		programElapsedSeconds?: number;
		programCurrentAudioSeconds?: number | null;
		programCanSwitch?: boolean;
		className?: string;
		onSwitchProgramItem?: (itemId: string) => boolean | void | Promise<boolean | void>;
		onAddProgramItems?: (chapterIds: string[]) => boolean | void | Promise<boolean | void>;
		onRemoveProgramItem?: (itemId: string) => boolean | void | Promise<boolean | void>;
		onReorderProgramItems?: (itemIds: string[]) => boolean | void | Promise<boolean | void>;
		onEditProgram?: () => void;
		hideHeading?: boolean;
		/** Inside the mobile drawer the outer drawer body owns scrolling. */
		embedded?: boolean;
	}

	let {
		kind,
		listeners,
		programItems = [],
		programSegments = [],
		programLibrary = [],
		programCanEdit = false,
		programCurrentItemId = null,
		programDurationSeconds = 0,
		programElapsedSeconds = 0,
		programCurrentAudioSeconds = null,
		programCanSwitch = false,
		className = '',
		onSwitchProgramItem,
		onAddProgramItems,
		onRemoveProgramItem,
		onReorderProgramItems,
		onEditProgram,
		hideHeading = false,
		embedded = false
	}: Props = $props();

	const programProgress = $derived(
		getBroadcastProgramListenProgress(programItems, programSegments, {
			currentItemId: programCurrentItemId,
			currentAudioSeconds: programCurrentAudioSeconds
		})
	);
</script>

<div
	class="hidden min-h-0 flex-1 flex-col p-3 {embedded
		? 'overflow-y-visible'
		: 'overflow-y-auto overscroll-contain'} {className}"
>
	<h2 class="sr-only">{strings.broadcasts.tabProgram}</h2>
	<BroadcastProgramSummary
		{kind}
		{listeners}
		{programItems}
		{programProgress}
		{programDurationSeconds}
		{programElapsedSeconds}
	/>

	<div class="mt-3">
		<BroadcastProgramPanel
			items={programItems}
			currentItemId={programCurrentItemId}
			{kind}
			progress={programProgress}
			canSwitch={programCanSwitch}
			onSwitch={onSwitchProgramItem}
			library={programLibrary}
			canEdit={programCanEdit}
			onAdd={onAddProgramItems}
			onRemove={onRemoveProgramItem}
			onReorder={onReorderProgramItems}
			{onEditProgram}
			{hideHeading}
		/>
	</div>
</div>
