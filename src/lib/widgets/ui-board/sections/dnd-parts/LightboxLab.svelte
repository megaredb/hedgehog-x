<script lang="ts">
	import { ImageLightbox } from '$lib/shared/ui/lightbox';
	import { Button } from '$lib/shared/ui/button';

	let open = $state(false);
</script>

<ImageLightbox
	bind:open
	src="/img/overlord.webp"
	alt="Обложка Overlord"
	caption="Overlord · 1920×1080 — «+» и перетаскивание при приближении"
/>

{#if !open}
	<div class="dnd-lightbox-reopen">
		<p class="ub-small">
			Лайтбокс закрыт. Откройте реальный просмотр: zoom, pan, pinch; Escape/крестик закрывают.
		</p>
		<Button type="button" size="sm" variant="outline" onclick={() => (open = true)}>
			Открыть лайтбокс
		</Button>
	</div>
{/if}

<style>
	.dnd-lightbox-reopen {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 10px;
		padding: 16px;
	}
</style>
