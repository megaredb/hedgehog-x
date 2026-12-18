<script lang="ts">
	import { ArrowUpRight } from '@lucide/svelte';
	import BoostyIcon from '$lib/components/ui/brand-icons/BoostyIcon.svelte';
	import { strings } from '$lib/constants/strings';

	let {
		title = 'Boosty',
		description = '',
		caption = strings.support.boostyCardLabel,
		class: className = ''
	}: { title?: string; description?: string; caption?: string; class?: string } = $props();

	const displayTitle = $derived(title.trim());
	const displayCaption = $derived(caption.trim());
</script>

<div
	class="relative aspect-[1.586/1] w-full overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_55%_75%,#ffd18c_0%,transparent_46%),radial-gradient(ellipse_at_15%_10%,#ff9d4c,transparent_55%),linear-gradient(135deg,#f15f2c,#ff8240_62%,#e94a20)] p-4 text-white shadow-[0_14px_35px_rgba(241,95,44,0.28)] sm:p-5 {className}"
>
	<div
		class="pointer-events-none absolute inset-0 [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:48px_48px] opacity-20"
	></div>
	<div
		class="pointer-events-none absolute top-[28%] left-[42%] h-1 w-1 rounded-full bg-white/50"
	></div>
	<div
		class="pointer-events-none absolute top-[62%] right-[27%] h-1.5 w-1.5 rounded-full bg-white/30"
	></div>

	<div class="relative flex items-start justify-between gap-3">
		<div class="flex min-w-0 items-center gap-2.5">
			<BoostyIcon size={30} />
			{#if displayTitle}
				<p class="line-clamp-1 text-xl font-extrabold tracking-tight sm:text-2xl">
					{displayTitle}
				</p>
			{/if}
		</div>
		<span
			class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/30 bg-white/20 text-white shadow-sm backdrop-blur-sm"
		>
			<ArrowUpRight class="h-5 w-5" />
		</span>
	</div>

	<div class="absolute inset-x-4 bottom-4 sm:inset-x-5 sm:bottom-5">
		{#if displayCaption}
			<p class="text-[10px] font-semibold tracking-[0.16em] text-white/70 uppercase">
				{displayCaption}
			</p>
		{/if}
		{#if description.trim()}
			<p class="mt-1 line-clamp-2 text-sm leading-snug font-semibold text-white/95">
				{description.trim()}
			</p>
		{/if}
	</div>
</div>
