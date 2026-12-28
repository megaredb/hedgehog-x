<script lang="ts">
	import { Button } from '$lib/shared/ui/button';
	import { adminStrings } from '$lib/shared/constants';

	let { loading, onloadmore }: { loading: boolean; onloadmore: () => void } = $props();
</script>

<div class="mt-3 border-t border-border/40 pt-3">
	<Button
		type="button"
		variant="ghost"
		size="sm"
		class="w-full text-xs"
		onclick={onloadmore}
		{loading}
		disabled={loading}
	>
		{loading ? adminStrings.r2LoadingMore : adminStrings.r2ShowMoreFiles}
	</Button>
</div>
