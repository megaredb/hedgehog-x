<script lang="ts">
	import { StatusBadge } from '$lib/shared/ui/status-badge';
	import { broadcastStatusLabel, broadcastStatusVariant } from './admin-broadcasts';

	let { kind }: { kind: string } = $props();
</script>

<StatusBadge variant={broadcastStatusVariant(kind)}>
	{broadcastStatusLabel(kind)}
</StatusBadge>
