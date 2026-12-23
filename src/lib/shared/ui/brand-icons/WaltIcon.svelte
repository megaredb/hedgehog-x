<script lang="ts">
	let { size = 20, class: className = '' }: { size?: number; class?: string } = $props();
</script>

<img
	src="/walt.png"
	alt="Walt"
	width={size}
	height={size}
	class="rounded-[22%] object-cover {className}"
	loading="eager"
	decoding="async"
/>
