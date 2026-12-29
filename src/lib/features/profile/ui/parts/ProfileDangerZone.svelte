<script lang="ts">
	import { ShieldAlert, Trash2 } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';

	interface Props {
		online: boolean;
		pending: boolean;
		onDelete: () => void;
	}

	let { online, pending, onDelete }: Props = $props();
</script>

<section class="mt-10 rounded-2xl border border-destructive/30 bg-destructive/5 p-6">
	<div class="flex items-center gap-2 text-destructive">
		<ShieldAlert class="size-5" />
		<h2 class="text-lg font-bold tracking-tight">{strings.profile.dangerZoneHeading}</h2>
	</div>
	<p class="mt-1 text-sm text-muted-foreground">
		{strings.profile.dangerZoneDesc}
	</p>
	<div class="mt-4">
		<Button
			variant="outline"
			class="text-destructive hover:text-destructive"
			loading={pending}
			disabled={pending || !online}
			title={!online ? strings.profile.unavailableOffline : strings.profile.deleteAccountBtn}
			onclick={onDelete}
		>
			<Trash2 class="size-4" />
			{strings.profile.deleteAccountBtn}
		</Button>
	</div>
</section>
