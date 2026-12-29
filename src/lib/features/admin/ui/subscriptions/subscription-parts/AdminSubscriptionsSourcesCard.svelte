<script lang="ts">
	import { resolve } from '$app/paths';
	import { adminStrings } from '$lib/shared/constants';
	import { Button } from '$lib/shared/ui/button';
	import { Card, CardContent } from '$lib/shared/ui/card';
	import { Settings2 } from '@lucide/svelte';
</script>

<Card class="border-border/60">
	<CardContent class="flex flex-wrap items-center justify-between gap-3 py-4 text-sm">
		<span class="text-muted-foreground">{adminStrings.tgDiscordSourcesDesc}</span>
		<Button href={resolve('/admin/users/integrations')} variant="outline" size="sm" class="gap-1">
			<Settings2 class="h-3.5 w-3.5" />
			{adminStrings.configureSourcesBtn}
		</Button>
	</CardContent>
</Card>
