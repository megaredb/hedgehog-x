<script lang="ts">
	interface Props {
		caption: string;
	}

	let { caption }: Props = $props();
</script>

<!-- Floating caption -->
<div class="pointer-events-none fixed inset-x-0 bottom-0 z-10 flex justify-center p-4 pb-6">
	<p
		class="pointer-events-auto max-w-xl rounded-[1.25rem] bg-black/65 px-4 py-2 text-center text-sm text-white/95 backdrop-blur-sm"
	>
		{caption}
	</p>
</div>
