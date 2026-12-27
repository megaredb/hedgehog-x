<script lang="ts">
	import { CircleHelp } from '@lucide/svelte';
	import * as Tooltip from '$lib/shared/ui/tooltip';
	import { Switch } from '$lib/shared/ui/switch';
	import { strings } from '$lib/shared/constants';

	interface Props {
		chatEnabled?: boolean;
		saveRecording?: boolean;
	}

	let { chatEnabled = $bindable(true), saveRecording = $bindable(true) }: Props = $props();
</script>

<div class="flex flex-col gap-3 text-sm">
	<div class="flex items-center gap-2">
		<span id="chat-enabled-switch-label">{strings.broadcasts.formChatEnabled}</span>
		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<button
						type="button"
						aria-label={strings.broadcasts.formChatEnabledHelpAria}
						class="inline-grid size-5 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition hover:border-foreground/40 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
						{...props}
					>
						<CircleHelp class="h-3.5 w-3.5" aria-hidden="true" />
					</button>
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content sideOffset={4} class="max-w-xs">
				{strings.broadcasts.formChatEnabledHelp}
			</Tooltip.Content>
		</Tooltip.Root>
		<Switch bind:checked={chatEnabled} aria-labelledby="chat-enabled-switch-label" />
	</div>
	<div class="flex items-center gap-2">
		<span id="save-recording-switch-label">{strings.broadcasts.formSaveRecording}</span>
		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<button
						type="button"
						aria-label={strings.broadcasts.formSaveRecordingHelpAria}
						class="inline-grid size-5 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition hover:border-foreground/40 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
						{...props}
					>
						<CircleHelp class="h-3.5 w-3.5" aria-hidden="true" />
					</button>
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content sideOffset={4} class="max-w-xs">
				{strings.broadcasts.formSaveRecordingHelp}
			</Tooltip.Content>
		</Tooltip.Root>
		<Switch bind:checked={saveRecording} aria-labelledby="save-recording-switch-label" />
	</div>
</div>
