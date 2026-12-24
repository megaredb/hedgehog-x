<script lang="ts">
	import { Heart, ListMusic, Pause, Play, SkipBack, SkipForward, Volume2 } from '@lucide/svelte';

	let playing = $state(false);
	let liked = $state(true);
	let volume = $state(65);
</script>

<section class="ap" aria-label="audio-player preview">
	<div class="ap-track">
		<span class="ap-cover" aria-hidden="true"><span>ТО</span></span>
		<div class="ap-meta">
			<strong>Глава 7. Тихий океан</strong>
			<small>Алексей Ветров · «Тихий океан»</small>
		</div>
		<button
			type="button"
			class="ap-icon"
			class:ap-icon--on={liked}
			aria-pressed={liked}
			aria-label="Нравится"
			onclick={() => (liked = !liked)}
		>
			<Heart size={14} aria-hidden="true" />
		</button>
	</div>

	<div class="ap-transport">
		<button type="button" class="ap-icon" aria-label="Предыдущая глава"
			><SkipBack size={16} aria-hidden="true" /></button
		>
		<button
			type="button"
			class="ap-play"
			aria-label={playing ? 'Пауза' : 'Слушать'}
			onclick={() => (playing = !playing)}
		>
			{#if playing}<Pause size={16} aria-hidden="true" />{:else}<Play
					size={16}
					aria-hidden="true"
				/>{/if}
		</button>
		<button type="button" class="ap-icon" aria-label="Следующая глава"
			><SkipForward size={16} aria-hidden="true" /></button
		>
	</div>

	<div class="ap-progress">
		<span class="ap-time">12:40</span>
		<div
			class="ap-bar"
			role="progressbar"
			aria-label="Прогресс главы"
			aria-valuemin="0"
			aria-valuemax="100"
			aria-valuenow="37"
		>
			<span style={`width: ${playing ? 39 : 37}%`}></span>
		</div>
		<span class="ap-time">34:05</span>
	</div>

	<div class="ap-side">
		<span class="ap-speed">1.25×</span>
		<Volume2 size={14} aria-hidden="true" />
		<input type="range" min="0" max="100" bind:value={volume} aria-label="Громкость" />
		<button type="button" class="ap-icon" aria-label="Очередь воспроизведения">
			<ListMusic size={15} aria-hidden="true" />
		</button>
	</div>
</section>

<style>
	.ap {
		display: grid;
		grid-template-columns: minmax(180px, 1.1fr) auto minmax(220px, 1.6fr) auto;
		align-items: center;
		gap: 18px;
		padding: 12px 14px;
		border: 1px solid var(--border);
		border-radius: 13px;
		background: color-mix(in oklab, var(--background) 70%, var(--muted));
		color: var(--foreground);
		font-size: 10px;
	}
	.ap-track {
		display: flex;
		align-items: center;
		gap: 9px;
		min-width: 0;
	}
	.ap-cover {
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		flex: none;
		border-radius: 7px;
		background: linear-gradient(150deg, #0f766e, #0c4a6e 55%, #1e1b4b);
		color: #ecfeff;
		font: 700 8px/1 var(--ub-mono);
		letter-spacing: 0.06em;
	}
	.ap-meta {
		min-width: 0;
	}
	.ap-meta strong {
		display: block;
		font-size: 11px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.ap-meta small {
		display: block;
		margin-top: 2px;
		font-size: 8.5px;
		color: var(--muted-foreground);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.ap-transport {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.ap-icon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 26px;
		height: 26px;
		border: 0;
		border-radius: 7px;
		background: transparent;
		color: var(--muted-foreground);
		cursor: pointer;
	}
	.ap-icon:hover {
		background: var(--accent);
		color: var(--foreground);
	}
	.ap-icon:focus-visible,
	.ap-play:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 1px;
	}
	.ap-icon--on {
		color: #e11d48;
	}
	.ap-play {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 34px;
		height: 34px;
		border: 0;
		border-radius: 50%;
		background: var(--primary);
		color: var(--primary-foreground);
		cursor: pointer;
	}
	.ap-play:hover {
		filter: brightness(1.08);
	}
	.ap-progress {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
	}
	.ap-time {
		font: 600 8.5px/1 var(--ub-mono);
		color: var(--muted-foreground);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.ap-bar {
		flex: 1;
		height: 5px;
		border-radius: 4px;
		background: var(--muted);
		overflow: hidden;
	}
	.ap-bar span {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--primary);
	}
	.ap-side {
		display: flex;
		align-items: center;
		gap: 7px;
		color: var(--muted-foreground);
	}
	.ap-speed {
		padding: 4px 6px;
		border-radius: 5px;
		background: var(--muted);
		color: var(--foreground);
		font: 600 8.5px/1 var(--ub-mono);
		white-space: nowrap;
	}
	.ap-side input {
		width: 64px;
		accent-color: var(--primary);
		height: 12px;
	}
</style>
