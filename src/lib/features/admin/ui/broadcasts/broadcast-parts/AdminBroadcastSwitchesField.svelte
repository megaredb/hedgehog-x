<script lang="ts">
	import { adminStrings } from '$lib/shared/constants';
	import { Switch } from '$lib/shared/ui/switch';

	let {
		saveRecording = $bindable(true),
		publishAfterEnd = $bindable(true),
		chatEnabled = $bindable(true)
	}: { saveRecording?: boolean; publishAfterEnd?: boolean; chatEnabled?: boolean } = $props();
</script>

<div class="grid gap-2 rounded-xl border bg-muted/20 p-4 sm:grid-cols-3">
	<label class="flex items-center gap-2 text-xs">
		<span>{adminStrings.broadcastsSaveRecording}</span>
		<Switch bind:checked={saveRecording} />
	</label>
	<label class="flex items-center gap-2 text-xs">
		<span>{adminStrings.broadcastsPublishAfterEnd}</span>
		<Switch bind:checked={publishAfterEnd} disabled={!saveRecording} />
	</label>
	<label class="flex items-center gap-2 text-xs">
		<span>{adminStrings.broadcastsChatEnabled}</span>
		<Switch bind:checked={chatEnabled} />
	</label>
</div>
