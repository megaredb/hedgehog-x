<script lang="ts">
	import FrameCell from '../page-parts/FrameCell.svelte';
	import type { ViewportFrame } from './viewports';

	let {
		title,
		note = '',
		frames,
		frameSrc,
		variant = 'phone'
	}: {
		/** Заголовок группы: размер(ы) viewport. */
		title: string;
		/** Что именно проверяет эта группа. */
		note?: string;
		frames: ViewportFrame[];
		frameSrc: (path: string) => string;
		variant?: 'desktop' | 'phone';
	} = $props();
</script>

<section class="ub-vp-group">
	<header class="ub-vp-head">
		<h3 class="ub-vp-title">{title}</h3>
		{#if note}<p class="ub-vp-note">{note}</p>{/if}
	</header>
	<div class="ub-vp-row">
		{#each frames as frame, index (frame.path + '@' + frame.width + 'x' + frame.height + '#' + index)}
			<FrameCell
				path={frame.path}
				src={frameSrc(frame.path)}
				label={frame.label}
				width={frame.width}
				height={frame.height}
				variant={frame.variant ?? variant}
				openMenu={frame.openMenu}
			/>
		{/each}
	</div>
</section>

<style>
	.ub-vp-group {
		display: flex;
		flex-direction: column;
		gap: 16px;
		width: max-content;
	}
	.ub-vp-head {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 14px;
		max-width: 1280px;
	}
	.ub-vp-title {
		margin: 0;
		font: 700 11px/1.5 var(--ub-mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--foreground);
		white-space: nowrap;
	}
	.ub-vp-note {
		margin: 0;
		max-width: 90ch;
		font-size: 12px;
		line-height: 1.6;
		color: var(--muted-foreground);
	}
	.ub-vp-row {
		display: flex;
		flex-wrap: nowrap;
		align-items: flex-start;
		gap: 44px 30px;
		width: max-content;
	}
</style>
