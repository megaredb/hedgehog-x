<script lang="ts">
	import BrandDiscordIcon from '$lib/components/ui/brand-icons/DiscordIcon.svelte';

	/** @deprecated Используйте `$lib/components/ui/brand-icons/DiscordIcon.svelte` напрямую. */
	let { class: className = 'h-4 w-4' }: { class?: string } = $props();
</script>

<BrandDiscordIcon class={className} decorative />
