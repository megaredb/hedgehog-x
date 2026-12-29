<script lang="ts">
	import { LogOut } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { UserAvatar } from '$lib/shared/ui/common';
	import { strings } from '$lib/shared/constants';

	interface Props {
		name: string;
		image?: string | null;
		premium?: boolean;
		premiumLifetime?: boolean;
		onSignOut: () => void | Promise<void>;
	}

	let { name, image = null, premium = false, premiumLifetime = false, onSignOut }: Props = $props();
</script>

<div class="space-y-4 rounded-lg border border-border/60 bg-muted/30 p-5 text-center">
	<div class="flex justify-center">
		<UserAvatar src={image} {name} {premium} {premiumLifetime} size={56} decorative />
	</div>
	<div>
		<p class="font-semibold">{name}</p>
	</div>
	<Button variant="outline" class="w-full" onclick={() => void onSignOut()}>
		<LogOut class="h-4 w-4" />
		{strings.common.signOut}
	</Button>
</div>
