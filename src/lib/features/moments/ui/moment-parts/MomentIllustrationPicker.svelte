<script lang="ts">
	import { Image as ImageIcon } from '@lucide/svelte';
	import type { OfflineIllustration } from '$lib/features/offline-db';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import { Label } from '$lib/shared/ui/label';

	let {
		illustrations,
		selectedId,
		onSelect
	}: {
		illustrations: OfflineIllustration[];
		selectedId: string;
		onSelect: (id: string) => void;
	} = $props();
</script>

{#if illustrations.length > 0}
	<div class="space-y-1.5">
		<Label class="text-xs">
			<ImageIcon class="mr-1 inline h-3 w-3" />
			Привязать иллюстрацию (необязательно)
		</Label>
		<div class="flex max-h-28 gap-2 overflow-x-auto pb-1">
			{#each illustrations as ill (ill.id)}
				{@const active = selectedId === ill.id}
				<button
					type="button"
					class="relative h-20 w-16 shrink-0 overflow-hidden rounded-lg border transition {active
						? 'border-primary ring-2 ring-primary'
						: 'border-border/60 opacity-75 hover:opacity-100'}"
					title={ill.caption || 'Иллюстрация'}
					aria-label={ill.caption || 'Выбрать иллюстрацию'}
					aria-pressed={active}
					onclick={() => onSelect(ill.id)}
				>
					<BlurhashImage
						src={ill.imageUrl}
						blurhash={ill.blurhash}
						alt={ill.caption || ''}
						class="h-full w-full"
						loading="lazy"
					/>
				</button>
			{/each}
		</div>
	</div>
{/if}
