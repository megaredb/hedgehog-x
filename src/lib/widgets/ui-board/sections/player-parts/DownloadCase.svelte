<script lang="ts">
	import { audioStore } from '$lib/features/audio-player';
	import * as Player from '$lib/widgets/audio-player/ui/player';
	import BoardGuard from './BoardGuard.svelte';
</script>

<div class="download-case">
	<BoardGuard>
		<Player.AudioPlayerDownload />
	</BoardGuard>
	{#if !audioStore.currentTrack}
		<p class="download-case__empty">
			<code>audioStore.currentTrack = null</code> → внешний <code>#if currentChapter</code> не рендерит
			DOM. Это реальное empty-состояние download-кнопки плеера, а не заглушка.
		</p>
	{/if}
</div>

<style>
	.download-case {
		min-width: 300px;
		max-width: 380px;
		padding: 8px 12px;
		border: 1px dashed var(--border);
		border-radius: 8px;
		background: var(--card);
	}
	.download-case__empty {
		font-size: 12px;
		line-height: 1.5;
		color: var(--muted-foreground);
	}
</style>
