<script lang="ts">
	import { DRIVE_IMPORT_MAX_TOTAL_BYTES } from '$lib/entities/drive';
	import { adminStrings } from '$lib/shared/constants';
	import { formatBytes } from '$lib/shared/lib/utils';

	interface Props {
		selectedCount: number;
		selectedBytes: number;
		audioMaxBytes: number;
	}

	let { selectedCount, selectedBytes, audioMaxBytes }: Props = $props();
</script>

<div class="flex flex-wrap items-center justify-between gap-2 text-xs">
	<p
		class={selectedBytes > DRIVE_IMPORT_MAX_TOTAL_BYTES
			? 'text-destructive'
			: 'text-muted-foreground'}
	>
		{adminStrings.driveImportSelectedPrefix}
		{selectedCount} · {formatBytes(selectedBytes)}
	</p>
	<p class="text-[11px] text-muted-foreground">
		до {formatBytes(audioMaxBytes)} на файл · до {formatBytes(DRIVE_IMPORT_MAX_TOTAL_BYTES)} на импорт
	</p>
</div>
