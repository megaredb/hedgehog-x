<script lang="ts">
	import { enhance } from '$app/forms';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import TimecodeInput from '$lib/shared/ui/TimecodeInput.svelte';
	import { Check, X } from '@lucide/svelte';
	import type { MomentPreviewState } from './moments-preview.svelte';
	import { momentTimecodeMax, type MomentSubmission } from './moments';

	let { submission, preview }: { submission: MomentSubmission; preview: MomentPreviewState } =
		$props();
</script>

<form
	method="POST"
	action="?/approve"
	use:enhance
	class="grid gap-3 rounded-lg border border-border/50 bg-card/50 p-3 sm:grid-cols-[1fr_210px_auto]"
>
	<input type="hidden" name="id" value={submission.id} />
	<input type="hidden" name="timestampSeconds" value={preview.getEditedSeconds(submission)} />
	<div class="space-y-1">
		<Label for={`title-${submission.id}`} class="text-xs">Название (можно уточнить)</Label>
		<Input
			id={`title-${submission.id}`}
			name="title"
			value={submission.title}
			maxlength={255}
			required
		/>
	</div>
	<div class="space-y-1">
		<div class="flex items-center justify-between gap-2">
			<Label for={`time-${submission.id}`} class="text-xs">Таймкод</Label>
			<button
				type="button"
				class="text-[11px] font-medium text-primary hover:underline"
				onclick={() => preview.capturePreviewTime(submission.id)}
			>
				Из плеера
			</button>
		</div>
		<TimecodeInput
			id={`time-${submission.id}`}
			value={preview.getEditedSeconds(submission)}
			max={momentTimecodeMax(submission.chapterDuration)}
			step={1}
			onchange={(sec) => preview.setEditedSeconds(submission.id, sec)}
		/>
	</div>
	<div class="flex items-end gap-2">
		<Button type="submit" size="sm" class="gap-1.5">
			<Check class="h-3.5 w-3.5" />
			Одобрить
		</Button>
	</div>
</form>

<form method="POST" action="?/reject" use:enhance class="flex flex-wrap gap-2">
	<input type="hidden" name="id" value={submission.id} />
	<Input
		name="reviewComment"
		placeholder="Причина отклонения (необязательно)"
		maxlength={300}
		class="h-8 max-w-sm text-xs"
	/>
	<Button type="submit" size="sm" variant="outline" class="h-8 gap-1 text-xs">
		<X class="h-3.5 w-3.5" />
		Отклонить
	</Button>
</form>
