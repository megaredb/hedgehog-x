<script lang="ts">
	import { CheckCircle2 } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';

	let {
		onProposeMore,
		onClose
	}: {
		onProposeMore: () => void;
		onClose: () => void;
	} = $props();
</script>

<div class="flex flex-col items-center gap-3 py-6 text-center">
	<CheckCircle2 class="h-10 w-10 text-success-500" />
	<div>
		<p class="text-sm font-semibold">Предложение отправлено</p>
		<p class="mt-1 text-xs text-muted-foreground">
			Спасибо! После проверки администратором таймкод появится в плеере.
		</p>
	</div>
	<div class="flex gap-2 pt-2">
		<Button type="button" variant="outline" size="sm" onclick={onProposeMore}>
			Предложить ещё
		</Button>
		<Button type="button" size="sm" onclick={onClose}>Закрыть</Button>
	</div>
</div>
