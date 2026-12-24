<script lang="ts">
	import { ArrowRight, Crown, X } from '@lucide/svelte';

	let closed = $state(false);
</script>

<section class="ad" aria-label="ad-banner preview">
	{#if closed}
		<button type="button" class="ad-restore" onclick={() => (closed = false)}>
			Рекламный баннер скрыт · показать снова
		</button>
	{:else}
		<div class="ad-media" aria-hidden="true">
			<span class="ad-mark">Реклама</span>
			<span class="ad-wave"></span>
			<span class="ad-wave ad-wave--2"></span>
			<span class="ad-media-text">premium<br />без рекламы</span>
		</div>
		<div class="ad-copy">
			<span class="ad-kicker"><Crown size={11} aria-hidden="true" /> HEDGEHOG Premium</span>
			<h3>Слушайте без рекламы и ограничений</h3>
			<p>Трансляции, чат и ранний доступ к главам — в одной подписке.</p>
			<span class="ad-part">AdFrameHeader · AdBannerMedia · CTA</span>
		</div>
		<button type="button" class="ad-cta"
			>Попробовать <ArrowRight size={12} aria-hidden="true" /></button
		>
		<button
			type="button"
			class="ad-close"
			aria-label="Скрыть баннер"
			onclick={() => (closed = true)}
		>
			<X size={13} aria-hidden="true" />
		</button>
	{/if}
</section>

<style>
	.ad {
		position: relative;
		display: grid;
		grid-template-columns: 210px minmax(0, 1fr) auto;
		align-items: center;
		gap: 16px;
		padding: 11px 40px 11px 11px;
		border: 1px solid var(--border);
		border-radius: 14px;
		background: color-mix(in oklab, var(--background) 72%, var(--muted));
		color: var(--foreground);
	}
	.ad-media {
		position: relative;
		display: flex;
		align-items: flex-end;
		min-height: 110px;
		padding: 10px;
		border-radius: 10px;
		background:
			radial-gradient(90% 70% at 80% 15%, rgb(251 191 36 / 38%), transparent 60%),
			linear-gradient(140deg, #1e1b4b, #0c4a6e 55%, #115e59);
		color: #fefce8;
		overflow: hidden;
	}
	.ad-mark {
		position: absolute;
		top: 7px;
		left: 8px;
		padding: 2px 5px;
		border-radius: 4px;
		background: rgb(0 0 0 / 42%);
		font: 600 7px/1 var(--ub-mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.ad-wave {
		position: absolute;
		right: -26px;
		top: 20px;
		width: 130px;
		height: 130px;
		border: 1px solid rgb(255 255 255 / 22%);
		border-radius: 50%;
	}
	.ad-wave--2 {
		inset: auto -8px -44px auto;
		top: auto;
		width: 92px;
		height: 92px;
		border-color: rgb(255 255 255 / 14%);
	}
	.ad-media-text {
		font-size: 15px;
		line-height: 0.95;
		font-weight: 800;
		letter-spacing: -0.03em;
	}
	.ad-copy {
		display: flex;
		flex-direction: column;
		gap: 5px;
		min-width: 0;
	}
	.ad-kicker {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font: 700 8px/1 var(--ub-mono);
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--muted-foreground);
	}
	.ad-copy h3 {
		margin: 0;
		font-size: 17px;
		line-height: 1.1;
		font-weight: 800;
		letter-spacing: -0.025em;
	}
	.ad-copy p {
		margin: 0;
		font-size: 10px;
		line-height: 1.45;
		color: var(--muted-foreground);
	}
	.ad-part {
		align-self: flex-start;
		margin-top: 2px;
		padding: 3px 5px;
		border: 1px dashed color-mix(in oklab, var(--ub-layer-widgets) 55%, transparent);
		border-radius: 4px;
		font: 600 7px/1 var(--ub-mono);
		color: var(--ub-layer-widgets);
	}
	.ad-cta {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 36px;
		padding: 0 14px;
		border: 0;
		border-radius: 9px;
		background: #f59e0b;
		color: #451a03;
		font: 700 10px/1 var(--ub-mono);
		white-space: nowrap;
		cursor: pointer;
	}
	.ad-cta:hover {
		filter: brightness(1.07);
	}
	.ad-cta:focus-visible,
	.ad-close:focus-visible,
	.ad-restore:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 1px;
	}
	.ad-close {
		position: absolute;
		top: 8px;
		right: 8px;
		display: grid;
		place-items: center;
		width: 24px;
		height: 24px;
		border: 0;
		border-radius: 6px;
		background: transparent;
		color: var(--muted-foreground);
		cursor: pointer;
	}
	.ad-close:hover {
		background: var(--accent);
		color: var(--foreground);
	}
	.ad-restore {
		grid-column: 1 / -1;
		justify-self: start;
		height: 30px;
		padding: 0 10px;
		border: 1px dashed var(--border);
		border-radius: 8px;
		background: transparent;
		color: var(--muted-foreground);
		font: 600 9px/1 var(--ub-mono);
		cursor: pointer;
	}
</style>
