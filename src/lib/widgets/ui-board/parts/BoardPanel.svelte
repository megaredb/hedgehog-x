<script lang="ts">
	import { Eye, ListTree, PanelLeftClose } from '@lucide/svelte';
	import BoardFilePanel from './BoardFilePanel.svelte';
	import BoardVisibilityPanel from './BoardVisibilityPanel.svelte';

	let {
		open,
		width,
		top,
		tab = $bindable<'files' | 'visibility'>('files'),
		onresize,
		oncollapse,
		onpick
	}: {
		open: boolean;
		width: number;
		top: number;
		tab?: 'files' | 'visibility';
		onresize: (width: number) => void;
		oncollapse: () => void;
		onpick: (path: string) => void;
	} = $props();

	const MIN_WIDTH = 240;
	const MAX_WIDTH = 680;
	let resizing = $state(false);
	const drag = { pointerId: -1, startX: 0, startWidth: 0 };

	function startResize(event: PointerEvent) {
		if (event.button !== 0) return;
		event.preventDefault();
		resizing = true;
		drag.pointerId = event.pointerId;
		drag.startX = event.clientX;
		drag.startWidth = width;
		try {
			(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		} catch {
			// Synthetic pointers may not support capture.
		}
	}

	function moveResize(event: PointerEvent) {
		if (!resizing || event.pointerId !== drag.pointerId) return;
		const next = Math.min(
			MAX_WIDTH,
			Math.max(MIN_WIDTH, drag.startWidth + event.clientX - drag.startX)
		);
		onresize(Math.round(next));
	}

	function finishResize(event?: PointerEvent) {
		if (!resizing) return;
		if (event && event.pointerId !== drag.pointerId) return;
		resizing = false;
		if (event) {
			try {
				(event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
			} catch {
				// Pointer capture was already lost.
			}
		}
	}
</script>

{#if open}
	<aside
		class="ub-panel"
		class:ub-panel--resizing={resizing}
		style={`top: ${top}px; width: ${width}px;`}
		aria-label="Навигация и видимость доски"
	>
		<header class="ub-panel-head">
			<div class="ub-panel-tabs" role="tablist" aria-label="Разделы панели">
				<button
					type="button"
					role="tab"
					aria-selected={tab === 'files'}
					class="ub-panel-tab"
					class:ub-panel-tab--active={tab === 'files'}
					onclick={() => (tab = 'files')}
				>
					<ListTree size={13} aria-hidden="true" />
					<span>Файлы</span>
				</button>
				<button
					type="button"
					role="tab"
					aria-selected={tab === 'visibility'}
					class="ub-panel-tab"
					class:ub-panel-tab--active={tab === 'visibility'}
					onclick={() => (tab = 'visibility')}
				>
					<Eye size={13} aria-hidden="true" />
					<span>Видимость</span>
				</button>
			</div>
			<button
				type="button"
				class="ub-panel-collapse"
				onclick={oncollapse}
				aria-label="Свернуть левую панель"
				title="Свернуть панель"
			>
				<PanelLeftClose size={14} aria-hidden="true" />
			</button>
		</header>
		<div class="ub-panel-body" role="tabpanel">
			{#if tab === 'files'}
				<BoardFilePanel {onpick} />
			{:else}
				<BoardVisibilityPanel />
			{/if}
		</div>
		<div
			class="ub-panel-resize"
			role="separator"
			aria-orientation="vertical"
			aria-label="Изменить ширину панели"
			title="Потяните, чтобы изменить ширину"
			onpointerdown={startResize}
			onpointermove={moveResize}
			onpointerup={finishResize}
			onpointercancel={finishResize}
			aria-valuenow={width}
			aria-valuemin={MIN_WIDTH}
			aria-valuemax={MAX_WIDTH}
		></div>
	</aside>
{/if}

<style>
	.ub-panel {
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
	}
	.ub-panel--resizing {
		cursor: col-resize;
	}
	.ub-panel-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 6px;
		padding: 7px 8px 7px 8px;
		border-bottom: 1px solid var(--border);
		flex: none;
	}
	.ub-panel-tabs {
		display: inline-flex;
		gap: 3px;
		padding: 2px;
		border-radius: 9px;
		background: var(--muted);
	}
	.ub-panel-tab {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		height: 26px;
		padding: 0 9px;
		border: 0;
		border-radius: 7px;
		background: transparent;
		color: var(--muted-foreground);
		font: 600 10px/1 var(--ub-mono);
		cursor: pointer;
	}
	.ub-panel-tab:hover {
		color: var(--foreground);
	}
	.ub-panel-tab--active {
		background: var(--background);
		color: var(--foreground);
		box-shadow: 0 1px 3px rgb(0 0 0 / 18%);
	}
	.ub-panel-tab:focus-visible,
	.ub-panel-collapse:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 1px;
	}
	.ub-panel-collapse {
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
	.ub-panel-collapse:hover {
		background: var(--accent);
		color: var(--foreground);
	}
	.ub-panel-body {
		display: flex;
		flex-direction: column;
		min-height: 0;
		flex: 1;
		padding: 8px 10px 10px;
		overflow: hidden;
	}
	.ub-panel-resize {
		position: absolute;
		top: 0;
		right: -5px;
		bottom: 0;
		width: 10px;
		padding: 0;
		border: 0;
		background: transparent;
		cursor: col-resize;
		touch-action: none;
	}
	.ub-panel-resize::after {
		content: '';
		position: absolute;
		top: 50%;
		left: 4px;
		width: 2px;
		height: 34px;
		border-radius: 2px;
		transform: translateY(-50%);
		background: var(--border);
		opacity: 0;
		transition: opacity 120ms ease;
	}
	.ub-panel:hover .ub-panel-resize::after,
	.ub-panel--resizing .ub-panel-resize::after {
		opacity: 1;
	}
</style>
