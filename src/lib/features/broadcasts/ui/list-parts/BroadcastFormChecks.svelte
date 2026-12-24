<script lang="ts">
	import { strings } from '$lib/shared/constants';

	interface Props {
		chatEnabled: boolean;
		saveRecording: boolean;
	}

	let { chatEnabled, saveRecording }: Props = $props();
</script>

<div class="flex flex-wrap gap-4 text-sm">
	<label class="flex items-center gap-2">
		<input
			type="checkbox"
			name="chatEnabled"
			value="true"
			checked={chatEnabled}
			class="h-4 w-4 accent-primary"
		/>
		{strings.broadcasts.formChatEnabled}
	</label>
	<label class="flex items-center gap-2">
		<input
			type="checkbox"
			name="keepRecording"
			value="true"
			checked={saveRecording}
			class="h-4 w-4 accent-primary"
		/>
		{strings.broadcasts.formSaveRecording}
	</label>
</div>
