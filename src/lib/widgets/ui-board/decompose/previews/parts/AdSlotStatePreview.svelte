<script lang="ts">
	import { resolveAdSlotState } from '$lib/widgets/ad-banner';
	import { Badge } from '$lib/shared/ui/badge';
	import { demoAdNow, demoAdSettings } from '../ad-demo';

	const viewerCases = [
		{ id: 'guest', label: 'Гость', viewer: { subscriptionActive: false, isAdmin: false } },
		{ id: 'subscriber', label: 'Подписчик', viewer: { subscriptionActive: true, isAdmin: false } },
		{ id: 'admin', label: 'Админ', viewer: { subscriptionActive: false, isAdmin: true } }
	];
	const rows = viewerCases.map((item) => ({
		...item,
		state: resolveAdSlotState(demoAdSettings, 'volume_below_chapters', item.viewer, demoAdNow)
	}));
</script>

<div class="space-y-2">
	{#each rows as row (row.id)}
		<div
			class="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-card px-2.5 py-1.5 text-[11px]"
		>
			<span class="font-semibold">{row.label}</span>
			<span class="flex items-center gap-1.5">
				<span class="text-muted-foreground">{row.state.slotConfig?.provider ?? '—'}</span>
				<Badge variant={row.state.visible ? 'default' : 'secondary'}>
					{row.state.visible ? 'виден' : 'скрыт'}
				</Badge>
			</span>
		</div>
	{/each}
	<p class="text-[10px] leading-relaxed text-muted-foreground">
		Настоящая resolveAdSlotState: hideForSubscribers скрывает слот подписчику и админу.
	</p>
</div>
