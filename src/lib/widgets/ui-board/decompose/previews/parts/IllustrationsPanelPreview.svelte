<script lang="ts">
	import { Eye, EyeOff, Image as ImageIcon } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';

	let revealed = $state(false);
	const cards = [
		{ id: 'i1', src: '/img/overlord.webp', caption: 'Обложка тома' },
		{ id: 'i2', src: '/img/mushoku_tensei.webp', caption: 'Иллюстрация главы 3' },
		{ id: 'i3', src: '/img/overlord.webp', caption: 'Карта мира' }
	];
</script>

<div class="space-y-2">
	<div class="flex items-center justify-between gap-2">
		<span class="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
			<ImageIcon class="size-3.5" /> 3 иллюстрации
		</span>
		<Button
			variant="outline"
			size="xs"
			aria-pressed={revealed}
			onclick={() => (revealed = !revealed)}
		>
			{#if revealed}
				<EyeOff class="size-3" />
			{:else}
				<Eye class="size-3" />
			{/if}
			{revealed ? 'Скрыть спойлеры' : 'Показать все'}
		</Button>
	</div>
	<div class="grid grid-cols-3 gap-1.5">
		{#each cards as card (card.id)}
			<figure
				class="relative aspect-[4/5] overflow-hidden rounded-lg border border-border/60 bg-muted"
			>
				<img
					src={card.src}
					alt={revealed ? card.caption : 'Спойлер'}
					class="h-full w-full object-cover transition {revealed ? '' : 'scale-110 blur-md'}"
					loading="lazy"
				/>
				{#if !revealed}
					<figcaption
						class="absolute inset-0 flex items-center justify-center bg-background/40 text-[10px] font-semibold"
					>
						Спойлер
					</figcaption>
				{/if}
			</figure>
		{/each}
	</div>
</div>
