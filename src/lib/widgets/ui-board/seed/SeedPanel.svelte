<script lang="ts">
	import { PanelLeftClose, RotateCcw, SkipBack, SkipForward } from '@lucide/svelte';
	import { seedNodes, seedNodesAt, seedSteps } from './seed-model';

	let {
		open,
		width,
		top,
		step,
		stepTotal,
		onsubmit,
		onclose
	}: {
		open: boolean;
		width: number;
		top: number;
		step: number;
		stepTotal: number;
		onsubmit: (step: number) => void;
		onclose: () => void;
	} = $props();

	const current = $derived(seedSteps.find((item) => item.step === step) ?? seedSteps[0]);
	const added = $derived(seedNodes.filter((node) => node.step === step));
	const visibleCount = $derived(seedNodesAt(step).length);
</script>

{#if open}
	<aside
		class="ub-seed-panel"
		style={`top: ${top}px; width: ${width}px;`}
		aria-label="Наполнение доски с нуля"
		data-seed-panel-ui
	>
		<header class="sp-head">
			<div>
				<span class="sp-eyebrow">Наполнение · сцена</span>
				<strong>Шаг {step} из {stepTotal}</strong>
			</div>
			<button
				type="button"
				class="sp-collapse"
				onclick={onclose}
				aria-label="Свернуть панель наполнения"
				title="Свернуть панель"
			>
				<PanelLeftClose size={14} aria-hidden="true" />
			</button>
		</header>
		<div class="sp-body">
			<section class="sp-current" aria-live="polite">
				<h2>{current.title}</h2>
				<p>{current.description}</p>
				<span class="sp-count">Узлов на сцене: {visibleCount} / {seedNodes.length}</span>
			</section>

			<div class="sp-steps" role="group" aria-label="Шаги наполнения 0–8">
				{#each seedSteps as item (item.step)}
					<button
						type="button"
						class="sp-step"
						class:sp-step--on={item.step === step}
						class:sp-step--past={item.step < step}
						aria-pressed={item.step === step}
						title={item.title}
						data-seed-step-button={item.step}
						onclick={() => onsubmit(item.step)}
					>
						<span>{item.step}</span>
						<small>{item.title}</small>
					</button>
				{/each}
			</div>

			<div class="sp-controls">
				<button
					type="button"
					class="sp-btn"
					data-seed-prev
					disabled={step <= 0}
					onclick={() => onsubmit(Math.max(0, step - 1))}
				>
					<SkipBack size={12} aria-hidden="true" /> Назад
				</button>
				<button
					type="button"
					class="sp-btn sp-btn--primary"
					data-seed-next
					disabled={step >= stepTotal}
					onclick={() => onsubmit(Math.min(stepTotal, step + 1))}
				>
					Далее <SkipForward size={12} aria-hidden="true" />
				</button>
				<button
					type="button"
					class="sp-btn sp-btn--ghost"
					data-seed-reset
					onclick={() => onsubmit(0)}
					title="Сброс на пустой каркас — шаг 0"
				>
					<RotateCcw size={12} aria-hidden="true" /> Сброс на 0
				</button>
			</div>

			<section class="sp-added" aria-label="Что добавлено на шаге">
				<h3>Добавлено на шаге {step}</h3>
				{#if added.length > 0}
					<ul>
						{#each added as node (node.id)}
							<li>
								<span class="sp-kind sp-kind--{node.kind}">{node.kind}</span>
								<code>{node.id}</code>
								<small>слой {node.layer} · x {node.x}, y {node.y}</small>
							</li>
						{/each}
					</ul>
				{:else if step === 0}
					<p>Пустой каркас: world пуст, связи выключены. Доступны холст, HUD, панель и сетка.</p>
				{:else}
					<p>
						Связи включены между всеми узлами сцены. Камера: «Вся сцена», «Каркас», «Контент»,
						«Страницы», «Связи».
					</p>
				{/if}
			</section>

			<p class="sp-note">
				Кнопка «Разложить» в шапке узла ведёт на /dev/ui-board/decompose/{'{widget|page}'}/{'{id}'}.
				Самодостаточные превью помечены mock: они не читают stores и route.
			</p>
		</div>
	</aside>
{/if}

<style>
	.ub-seed-panel {
		position: fixed;
		left: 12px;
		bottom: 40px;
		z-index: 35;
		display: flex;
		flex-direction: column;
		min-height: 180px;
		border: 1px solid var(--border);
		border-radius: 14px;
		background: var(--popover);
		color: var(--popover-foreground);
		box-shadow: 0 18px 50px rgb(0 0 0 / 22%);
		user-select: none;
		font-size: 11px;
	}
	.sp-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		padding: 9px 10px;
		border-bottom: 1px solid var(--border);
		flex: none;
	}
	.sp-head strong {
		display: block;
		font-size: 13px;
		letter-spacing: -0.01em;
	}
	.sp-eyebrow {
		display: block;
		margin-bottom: 2px;
		font: 700 8px/1 var(--ub-mono);
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--muted-foreground);
	}
	.sp-collapse {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 28px;
		height: 28px;
		border: 1px solid transparent;
		border-radius: 8px;
		background: transparent;
		color: var(--muted-foreground);
		cursor: pointer;
	}
	.sp-collapse:hover {
		background: var(--accent);
		color: var(--foreground);
	}
	.sp-body {
		display: flex;
		flex-direction: column;
		gap: 10px;
		min-height: 0;
		flex: 1;
		padding: 10px;
		overflow: auto;
	}
	.sp-current {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.sp-current h2 {
		margin: 0;
		font-size: 15px;
		line-height: 1.1;
		letter-spacing: -0.02em;
	}
	.sp-current p {
		margin: 0;
		font-size: 10px;
		line-height: 1.45;
		color: var(--muted-foreground);
	}
	.sp-count {
		font: 600 8.5px/1.4 var(--ub-mono);
		color: var(--muted-foreground);
	}
	.sp-steps {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 4px;
	}
	.sp-step {
		display: flex;
		align-items: center;
		gap: 5px;
		min-width: 0;
		padding: 5px 6px;
		border: 1px solid var(--border);
		border-radius: 7px;
		background: transparent;
		color: var(--muted-foreground);
		font: 600 9px/1.2 var(--ub-mono);
		text-align: left;
		cursor: pointer;
	}
	.sp-step > span {
		display: grid;
		place-items: center;
		width: 17px;
		height: 17px;
		flex: none;
		border-radius: 5px;
		background: var(--muted);
		color: var(--foreground);
		font-size: 9px;
	}
	.sp-step small {
		font: 500 8px/1.2 var(--ub-mono);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.sp-step:hover {
		background: var(--accent);
		color: var(--foreground);
	}
	.sp-step:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 1px;
	}
	.sp-step--past {
		border-color: color-mix(in oklab, var(--primary) 30%, var(--border));
		color: var(--foreground);
	}
	.sp-step--past > span {
		background: color-mix(in oklab, var(--primary) 18%, var(--muted));
	}
	.sp-step--on {
		border-color: transparent;
		background: var(--primary);
		color: var(--primary-foreground);
	}
	.sp-step--on > span {
		background: color-mix(in oklab, var(--primary-foreground) 22%, transparent);
		color: var(--primary-foreground);
	}
	.sp-controls {
		display: flex;
		flex-wrap: wrap;
		gap: 5px;
	}
	.sp-btn {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		height: 28px;
		padding: 0 9px;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--background);
		color: var(--foreground);
		font: 600 9px/1 var(--ub-mono);
		cursor: pointer;
		white-space: nowrap;
	}
	.sp-btn:hover:not(:disabled) {
		background: var(--accent);
	}
	.sp-btn:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 1px;
	}
	.sp-btn:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.sp-btn--primary {
		border-color: transparent;
		background: var(--primary);
		color: var(--primary-foreground);
	}
	.sp-btn--primary:hover:not(:disabled) {
		background: var(--primary);
		filter: brightness(1.08);
	}
	.sp-btn--ghost {
		border-style: dashed;
		color: var(--muted-foreground);
	}
	.sp-added {
		display: flex;
		flex-direction: column;
		gap: 5px;
		padding-top: 8px;
		border-top: 1px dashed var(--border);
	}
	.sp-added h3 {
		margin: 0;
		font: 700 8px/1 var(--ub-mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted-foreground);
	}
	.sp-added ul {
		display: flex;
		flex-direction: column;
		gap: 4px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.sp-added li {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 5px;
	}
	.sp-added code {
		font: 700 9px/1.3 var(--ub-mono);
		color: var(--foreground);
	}
	.sp-added small {
		font: 500 8px/1.3 var(--ub-mono);
		color: var(--muted-foreground);
	}
	.sp-added p {
		margin: 0;
		font-size: 9px;
		line-height: 1.45;
		color: var(--muted-foreground);
	}
	.sp-kind {
		padding: 2px 4px;
		border-radius: 4px;
		border: 1px solid var(--border);
		font: 700 7px/1 var(--ub-mono);
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--muted-foreground);
	}
	.sp-kind--widget {
		color: var(--ub-layer-widgets);
		border-color: color-mix(in oklab, var(--ub-layer-widgets) 45%, transparent);
	}
	.sp-kind--page {
		color: var(--ub-layer-pages);
		border-color: color-mix(in oklab, var(--ub-layer-pages) 45%, transparent);
	}
	.sp-kind--layout {
		color: var(--ub-layer-app);
		border-color: color-mix(in oklab, var(--ub-layer-app) 45%, transparent);
	}
	.sp-kind--part {
		color: var(--ub-layer-entities);
		border-color: color-mix(in oklab, var(--ub-layer-entities) 45%, transparent);
	}
	.sp-note {
		margin: 0;
		font-size: 8.5px;
		line-height: 1.5;
		color: var(--muted-foreground);
	}
</style>
