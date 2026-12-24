<script lang="ts">
	import { strings } from '$lib/shared/constants';

	interface Props {
		coverUrl: string | null;
		title: string;
	}

	let { coverUrl, title }: Props = $props();
</script>

<div
	class="relative z-10 flex h-full min-h-0 items-center justify-center p-2 sm:p-3"
	role="region"
	aria-label={strings.broadcasts.broadcastEndedTitle}
>
	<div class="relative flex h-full w-full max-w-4xl items-center justify-center">
		<img
			src={coverUrl ?? '/logo.webp'}
			alt={coverUrl ? title : strings.broadcasts.coverAlt}
			class="h-auto max-h-full w-auto max-w-full rounded-2xl object-contain shadow-[0_20px_80px_rgba(0,0,0,0.55)]"
		/>
		<div
			class="absolute top-1/2 left-1/2 z-20 w-[min(88vw,30rem)] -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-white/20 bg-black/55 px-5 py-6 text-center text-white shadow-2xl backdrop-blur-md sm:px-8 sm:py-8"
		>
			<p class="text-[10px] font-bold tracking-[0.18em] text-white/75 uppercase">
				{strings.broadcasts.statusEnded}
			</p>
			<p class="mt-2 text-2xl font-black tracking-tight sm:text-4xl">
				{strings.broadcasts.broadcastEndedTitle}
			</p>
			<p class="mt-3 text-xs text-white/75 sm:text-sm">{title}</p>
		</div>
	</div>
</div>
