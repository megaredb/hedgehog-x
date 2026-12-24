<script lang="ts">
	import { Eye, EyeOff, Lock, Sparkles } from '@lucide/svelte';

	const cards = [
		{ id: 'i-1', title: 'Тихий океан', hint: 'Глава 7 · 00:12:40', tone: 0 },
		{ id: 'i-2', title: 'Старый маяк', hint: 'Глава 5 · 00:08:10', tone: 1 },
		{ id: 'i-3', title: 'За горизонтом', hint: 'Глава 9 · 00:21:05', tone: 2 }
	];
	let showAll = $state(false);
	let revealed = $state<Record<string, boolean>>({});

	function isRevealed(id: string): boolean {
		return showAll || Boolean(revealed[id]);
	}

	function toggleCard(id: string) {
		if (showAll) return;
		revealed[id] = !revealed[id];
	}
</script>

<section class="ig" class:ig--all={showAll} aria-label="illustrations-gallery preview">
	<div class="ig-head">
		<span><Sparkles size={12} aria-hidden="true" /> 3 иллюстрации</span>
		<button
			type="button"
			class="ig-switch"
			class:ig-switch--on={showAll}
			aria-pressed={showAll}
			data-seed-gallery-switcher
			onclick={() => (showAll = !showAll)}
		>
			{#if showAll}<EyeOff size={12} aria-hidden="true" /> Скрыть все{:else}<Eye
					size={12}
					aria-hidden="true"
				/> Показать все{/if}
		</button>
	</div>
	<div class="ig-grid">
		{#each cards as card (card.id)}
			<article
				class="ig-card"
				class:ig-card--revealed={isRevealed(card.id)}
				data-seed-gallery-card={card.id}
				data-revealed={isRevealed(card.id)}
			>
				<div class="ig-art ig-art--{card.tone}" aria-hidden="true"><span></span></div>
				{#if isRevealed(card.id)}
					<div class="ig-caption">
						<strong>{card.title}</strong>
						<small>{card.hint}</small>
					</div>
				{:else}
					<button
						type="button"
						class="ig-spoiler"
						onclick={() => toggleCard(card.id)}
						aria-label={`Показать иллюстрацию: ${card.title}`}
					>
						<Lock size={16} aria-hidden="true" />
						<strong>Спойлер</strong>
						<small>Нажмите, чтобы открыть</small>
					</button>
				{/if}
				<span class="ig-tag">Глава {card.tone + 5}</span>
			</article>
		{/each}
	</div>
	<p class="ig-note">
		Свитчер «Показать все» открывает все спойлер-карточки; поштучно — кнопка на карточке.
	</p>
</section>

<style>
	.ig {
		display: flex;
		flex-direction: column;
		gap: 9px;
		color: var(--foreground);
	}
	.ig-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
	.ig-head > span {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font: 600 9px/1 var(--ub-mono);
		color: var(--muted-foreground);
	}
	.ig-switch {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		height: 28px;
		padding: 0 10px;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--background);
		color: var(--foreground);
		font: 600 9px/1 var(--ub-mono);
		cursor: pointer;
		white-space: nowrap;
	}
	.ig-switch:hover {
		background: var(--accent);
	}
	.ig-switch:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 1px;
	}
	.ig-switch--on {
		border-color: transparent;
		background: var(--primary);
		color: var(--primary-foreground);
	}
	.ig-grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 8px;
	}
	.ig-card {
		position: relative;
		min-height: 148px;
		border: 1px solid var(--border);
		border-radius: 10px;
		background: var(--background);
		overflow: hidden;
	}
	.ig-art {
		position: absolute;
		inset: 0;
		background: linear-gradient(155deg, #0f766e, #0c4a6e 50%, #1e1b4b);
		transition: filter 160ms ease;
	}
	.ig-art--1 {
		background: linear-gradient(155deg, #9f1239, #3b0764 55%, #020617);
	}
	.ig-art--2 {
		background: linear-gradient(155deg, #b45309, #7c2d12 50%, #1c1917);
	}
	.ig-art span {
		position: absolute;
		right: -22px;
		top: 18px;
		width: 104px;
		height: 104px;
		border: 1px solid rgb(255 255 255 / 22%);
		border-radius: 50%;
	}
	.ig-art span::after {
		content: '';
		position: absolute;
		inset: 20px;
		border: 1px solid rgb(255 255 255 / 16%);
		border-radius: 50%;
	}
	.ig-card:not(.ig-card--revealed) .ig-art {
		filter: blur(12px) saturate(0.8) brightness(0.62);
		transform: scale(1.12);
	}
	.ig-spoiler {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 4px;
		border: 0;
		background: rgb(4 8 16 / 38%);
		color: #f8fafc;
		font: inherit;
		cursor: pointer;
	}
	.ig-spoiler strong {
		font: 700 10px/1 var(--ub-mono);
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.ig-spoiler small {
		font-size: 8px;
		opacity: 0.75;
	}
	.ig-spoiler:hover {
		background: rgb(4 8 16 / 28%);
	}
	.ig-spoiler:focus-visible {
		outline: 2px solid #fff;
		outline-offset: -3px;
	}
	.ig-caption {
		position: absolute;
		left: 8px;
		right: 8px;
		bottom: 8px;
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 6px 7px;
		border-radius: 7px;
		background: rgb(4 8 16 / 62%);
		color: #f8fafc;
		backdrop-filter: blur(6px);
	}
	.ig-caption strong {
		font-size: 10px;
	}
	.ig-caption small {
		font: 500 8px/1 var(--ub-mono);
		opacity: 0.78;
	}
	.ig-tag {
		position: absolute;
		top: 7px;
		left: 7px;
		padding: 3px 5px;
		border-radius: 4px;
		background: rgb(0 0 0 / 46%);
		color: #f8fafc;
		font: 700 7px/1 var(--ub-mono);
		letter-spacing: 0.05em;
		text-transform: uppercase;
	}
	.ig-note {
		margin: 0;
		font-size: 9px;
		line-height: 1.45;
		color: var(--muted-foreground);
	}
</style>
