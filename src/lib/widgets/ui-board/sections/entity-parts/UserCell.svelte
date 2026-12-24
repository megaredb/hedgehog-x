<script lang="ts">
	import { CircleAlert, TriangleAlert } from '@lucide/svelte';
	import PersonCard from '$lib/features/about/ui/PersonCard.svelte';
	import { Card } from '$lib/shared/ui/card';
	import { Skeleton } from '$lib/shared/ui/skeleton';

	type UserState =
		'default' | 'hover' | 'pressed' | 'selected' | 'loading' | 'warning' | 'error' | 'disabled';

	let { state = 'default' }: { state?: UserState } = $props();

	const warning = $derived(state === 'warning');
	const failed = $derived(state === 'error');
	const disabled = $derived(state === 'disabled');
	const avatar = { src: null, premium: true };
</script>

{#if state === 'loading'}
	<Card
		class="w-[266px] gap-0 overflow-hidden rounded-2xl border border-border/60 bg-card/60 p-6 shadow-xs ring-0"
		aria-busy="true"
		aria-label="Загрузка пользователя"
	>
		<div class="flex items-start gap-4">
			<Skeleton class="h-14 w-14 shrink-0 rounded-full" />
			<div class="flex-1 space-y-2">
				<Skeleton class="h-5 w-3/4" />
				<Skeleton class="h-3 w-1/2" />
				<Skeleton class="h-3 w-full" />
				<Skeleton class="h-3 w-4/5" />
			</div>
		</div>
	</Card>
{:else}
	<div class="w-[266px] space-y-2" data-user-state={state}>
		{#if warning || failed}
			<div
				class="flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] leading-snug font-medium {warning
					? 'border-warning-500/40 bg-warning-500/10 text-warning-700 dark:text-warning-300'
					: 'border-destructive/40 bg-destructive/10 text-destructive'}"
				role={failed ? 'alert' : 'status'}
			>
				{#if warning}
					<TriangleAlert class="mt-px h-3.5 w-3.5 shrink-0" />
				{:else}
					<CircleAlert class="mt-px h-3.5 w-3.5 shrink-0" />
				{/if}
				<span>{warning ? 'Почта не подтверждена' : 'Не удалось загрузить профиль'}</span>
			</div>
		{/if}
		<div
			class="ub-force-surface rounded-2xl {disabled
				? 'pointer-events-none opacity-50 grayscale-[0.35] select-none'
				: ''}"
			aria-disabled={disabled ? 'true' : undefined}
			inert={disabled}
		>
			<PersonCard
				variant="credits"
				name="Анна Ковалёва"
				role="Подписчик · до 12.01.2027"
				description="Читает 3 книги · 12 закладок"
				{avatar}
			/>
		</div>
	</div>
{/if}
