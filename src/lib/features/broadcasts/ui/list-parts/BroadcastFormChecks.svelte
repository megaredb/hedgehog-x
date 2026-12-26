<script lang="ts">
	import { strings } from '$lib/shared/constants';

	interface Props {
		chatEnabled?: boolean;
		saveRecording?: boolean;
	}

	let { chatEnabled = $bindable(true), saveRecording = $bindable(true) }: Props = $props();
</script>

<div class="flex flex-wrap gap-4 text-sm">
	<label class="flex items-center gap-2">
		<input
			type="checkbox"
			name="chatEnabled"
			value="true"
			checked={chatEnabled}
			onchange={(event) => (chatEnabled = event.currentTarget.checked)}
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
			onchange={(event) => (saveRecording = event.currentTarget.checked)}
			class="h-4 w-4 accent-primary"
		/>
		{strings.broadcasts.formSaveRecording}
	</label>
</div>
