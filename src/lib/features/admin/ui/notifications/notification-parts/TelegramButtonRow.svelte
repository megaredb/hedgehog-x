<script lang="ts">
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import type { TelegramButtonRowModel } from './notifications';

	let { row }: { row: TelegramButtonRowModel } = $props();
</script>

<div class="grid gap-2 sm:grid-cols-[minmax(0,150px)_minmax(0,1fr)] sm:items-end">
	<label
		class="flex h-9 cursor-pointer items-center gap-2 rounded-md border border-border/60 bg-muted/20 px-2.5"
	>
		<input
			type="checkbox"
			name={row.enabledName}
			class="h-4 w-4 accent-primary"
			checked={row.enabled}
			aria-label={row.checkboxAriaLabel}
		/>
		<span class="text-xs font-medium">{row.label}</span>
	</label>
	<div>
		<Label for={row.textId} class="text-[11px] text-muted-foreground">Подпись кнопки</Label>
		<Input
			id={row.textId}
			name={row.textName}
			value={row.text}
			maxlength={64}
			required
			aria-label={row.textAriaLabel}
		/>
	</div>
</div>
