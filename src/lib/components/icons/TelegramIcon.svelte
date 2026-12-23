<script lang="ts">
	import BrandTelegramIcon from '$lib/components/ui/brand-icons/TelegramIcon.svelte';

	/** @deprecated Используйте `$lib/components/ui/brand-icons/TelegramIcon.svelte` напрямую. */
	let { class: className = 'h-4 w-4' }: { class?: string } = $props();
</script>

<BrandTelegramIcon class={className} decorative />
