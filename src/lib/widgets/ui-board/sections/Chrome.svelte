<script lang="ts">
	import BoardSection from '../parts/BoardSection.svelte';
	import Specimen from '../parts/Specimen.svelte';
	import { AppNavigation, ThemeSwitchButton } from '$lib/widgets/header';
	import { AppBreadcrumbs } from '$lib/widgets/layout';
	import GlobalPlayer from '$lib/widgets/audio-player/ui/GlobalPlayer.svelte';
	import { audioStore } from '$lib/features/audio-player';

	const queueLength = $derived(audioStore.queue.length);
</script>

<BoardSection
	id="level-chrome"
	index="05"
	title="chrome — оболочка приложения"
	subtitle="Реальная оболочка без копий: AppNavigation, AppBreadcrumbs, ThemeSwitchButton и GlobalPlayer смонтированы внутри кадров холста в текущем page-контексте /dev/ui-board."
>
	<div class="chrome-layout">
		<Specimen file="src/lib/widgets/header/AppNavigation.svelte" provenance="real">
			<div class="chrome-sidebar-frame">
				<AppNavigation />
			</div>
		</Specimen>

		<div class="chrome-column">
			<Specimen file="src/lib/widgets/layout/AppBreadcrumbs.svelte" provenance="real">
				<div class="chrome-breadcrumbs-frame">
					<AppBreadcrumbs />
				</div>
			</Specimen>

			<Specimen file="src/lib/widgets/header/ThemeSwitchButton.svelte" provenance="real">
				<div class="chrome-row">
					<ThemeSwitchButton />
					<p class="ub-small">Кнопка читает и переключает общий themeState приложения.</p>
				</div>
			</Specimen>

			<Specimen file="src/lib/widgets/audio-player/ui/GlobalPlayer.svelte" provenance="real">
				<div class="chrome-player-frame" data-player-empty={queueLength === 0}>
					<GlobalPlayer />
					{#if queueLength === 0}
						<p class="chrome-player-empty">
							<code>audioStore.queue.length = 0</code> → GlobalPlayer рендерит пустой DOM (внешний
							<code>{'{#if}'}</code>
							по <code>queue.length &gt; 0</code>). Это настоящий empty state компонента, а не
							заглушка.
						</p>
					{/if}
				</div>
			</Specimen>
		</div>
	</div>
</BoardSection>

<style>
	.chrome-layout {
		display: flex;
		align-items: flex-start;
		gap: 40px 56px;
		flex-wrap: wrap;
		max-width: 1480px;
	}

	.chrome-column {
		display: flex;
		flex-direction: column;
		gap: 44px;
		min-width: 0;
	}

	.chrome-sidebar-frame {
		position: relative;
		width: 280px;
		height: 760px;
		overflow: hidden;
		border: 1px solid var(--border);
		border-radius: 16px;
		background: var(--background);
		transform: translateZ(0);
	}

	/* Кадр фиксирует высоту: сайдбар компонента (h-screen) подстраивается под showcase-область. */
	.chrome-sidebar-frame :global(aside) {
		height: 100%;
		min-height: 0;
	}

	.chrome-breadcrumbs-frame {
		width: 640px;
		max-width: 100%;
		overflow: hidden;
		border: 1px solid var(--border);
		border-radius: 16px;
		background: var(--background);
	}

	.chrome-row {
		display: flex;
		align-items: center;
		gap: 16px;
		padding: 16px;
		border: 1px solid var(--border);
		border-radius: 16px;
		background: var(--background);
		width: max-content;
		max-width: 100%;
	}

	.chrome-player-frame {
		position: relative;
		width: 920px;
		max-width: 100%;
		min-height: 96px;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 16px;
		overflow: hidden;
		border: 1px dashed var(--border);
		border-radius: 16px;
		background: var(--background);
		transform: translateZ(0);
	}

	.chrome-player-empty {
		max-width: 68ch;
		text-align: center;
		font-size: 12px;
		line-height: 1.6;
		color: var(--muted-foreground);
	}
	.chrome-player-empty code {
		font-family: var(--ub-mono);
		font-size: 11px;
		color: var(--foreground);
	}
</style>
