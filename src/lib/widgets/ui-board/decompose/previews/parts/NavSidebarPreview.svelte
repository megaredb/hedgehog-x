<script lang="ts">
	import { BookOpen, Crown, Headphones, Heart, Home, Radio } from '@lucide/svelte';

	const items = [
		{ label: 'Главная', icon: Home, active: false },
		{ label: 'Каталог', icon: BookOpen, active: true },
		{ label: 'Трансляции', icon: Radio, active: false },
		{ label: 'Подписка', icon: Crown, active: false },
		{ label: 'Избранное', icon: Heart, active: false }
	];
</script>

<nav class="flex flex-col gap-1" aria-label="Макет навигации">
	<div class="mb-2 flex items-center gap-2 px-2">
		<span
			class="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground"
		>
			<Headphones class="size-4" />
		</span>
		<span class="text-xs font-extrabold tracking-tight">
			HEDGEHOG<span class="text-primary">.INC</span>
		</span>
	</div>
	{#each items as item (item.label)}
		{@const Icon = item.icon}
		<span
			class="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[11px] font-medium {item.active
				? 'bg-accent text-foreground'
				: 'text-muted-foreground'}"
		>
			<Icon class="size-3.5" />{item.label}
		</span>
	{/each}
</nav>
