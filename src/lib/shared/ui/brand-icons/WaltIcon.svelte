<script lang="ts">
	let {
		size = 20,
		class: className = '',
		decorative = false
	}: { size?: number; class?: string; decorative?: boolean } = $props();
</script>

<img
	src="/walt.png"
	alt={decorative ? '' : 'Walt'}
	aria-hidden={decorative ? 'true' : undefined}
	width={size}
	height={size}
	class="rounded-[22%] object-cover {className}"
	loading="eager"
	decoding="async"
/>
