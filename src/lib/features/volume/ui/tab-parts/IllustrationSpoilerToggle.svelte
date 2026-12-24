<script lang="ts">
	import { Eye } from '@lucide/svelte';
	import { Switch } from '$lib/shared/ui/switch';
	import { strings } from '$lib/shared/constants';

	interface Props {
		checked: boolean;
		onChange: (checked: boolean) => void;
	}

	let { checked, onChange }: Props = $props();
</script>

<label
	class="mb-4 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border/60 bg-card/60 px-4 py-3 text-xs"
>
	<div class="flex items-center gap-2">
		<Eye class="h-4 w-4 text-primary" />
		<div>
			<p class="font-semibold">
				{checked ? strings.volume.hideSpoilersBtn : strings.volume.showAllIllustrationsBtn}
			</p>
			<p class="text-[11px] text-muted-foreground">
				{strings.volume.spoilersHint}
			</p>
		</div>
	</div>
	<Switch
		{checked}
		onCheckedChange={(next) => {
			onChange(next);
		}}
		aria-label={strings.volume.showAllIllustrationsBtn}
	/>
</label>
