<script lang="ts">
	import { Clock, Headphones, Heart, ListMusic, Star } from '@lucide/svelte';
</script>

<div class="bsc">
	<span class="bsc-chip"
		><Heart size={12} aria-hidden="true" /> 12,4 тыс. <small>лайков</small></span
	>
	<span class="bsc-chip"
		><Clock size={12} aria-hidden="true" /> 3 206 ч <small>прослушано</small></span
	>
	<span class="bsc-chip"><ListMusic size={12} aria-hidden="true" /> 42 <small>главы</small></span>
	<span class="bsc-chip"><Headphones size={12} aria-hidden="true" /> 4 <small>версии</small></span>
	<span class="bsc-chip bsc-chip--rate"><Star size={12} aria-hidden="true" /> 4,8</span>
	<p class="bsc-note">
		BookStatsChips: числа форматируются до одного знака; чипы переносятся, не ломая hero.
	</p>
</div>

<style>
	.bsc {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
	}
	.bsc-chip {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 6px 9px;
		border-radius: 22px;
		background: var(--muted);
		color: var(--foreground);
		font: 600 9.5px/1 var(--ub-mono);
		white-space: nowrap;
	}
	.bsc-chip small {
		font-weight: 500;
		font-size: 8px;
		color: var(--muted-foreground);
	}
	.bsc-chip--rate {
		background: color-mix(in oklab, #f59e0b 18%, var(--muted));
	}
	.bsc-note {
		flex-basis: 100%;
		margin: 2px 0 0;
		font-size: 9px;
		line-height: 1.5;
		color: var(--muted-foreground);
	}
</style>
