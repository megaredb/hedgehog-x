<script lang="ts">
	import type { BroadcastGif } from '$lib/entities/broadcast';
	import { Star, Trash2 } from '@lucide/svelte';

	interface Props {
		gif: BroadcastGif;
		coverGifId: string | null;
		busy: boolean;
		onsetcover: (gifId: string) => void;
		ontoggle: (gifId: string, active: boolean) => void;
		ondelete: (gifId: string) => void;
	}

	let { gif, coverGifId, busy, onsetcover, ontoggle, ondelete }: Props = $props();

	const isCover = $derived(coverGifId === gif.id);
</script>

<div class="rounded-xl border border-border/50 bg-muted/20 p-2 {gif.isActive ? '' : 'opacity-55'}">
	<video
		src={gif.mediaUrl}
		class="h-40 w-full rounded-lg object-cover"
		autoplay
		loop
		muted
		playsinline
	></video>
	<div class="mt-1.5 text-xs font-medium">{gif.title}</div>
	<div class="mt-2 grid grid-cols-2 gap-1">
		<button
			type="button"
			class="col-span-2 flex h-6 items-center justify-center gap-1 rounded-md border px-1 text-[10px] transition {isCover
				? 'border-primary bg-primary/15 text-primary'
				: 'border-border/60 hover:bg-muted'}"
			onclick={() => onsetcover(gif.id)}
			disabled={busy || isCover}
			aria-label={isCover ? 'Иконка набора' : 'Сделать иконкой набора'}
		>
			<Star class="h-3 w-3" />
			{isCover ? 'Иконка' : 'Иконкой'}
		</button>
		<button
			type="button"
			class="h-6 rounded-md border border-border/60 px-1 text-[10px] hover:bg-muted disabled:opacity-40"
			onclick={() => ontoggle(gif.id, !gif.isActive)}
			disabled={busy}
			aria-label={gif.isActive ? 'Скрыть GIF' : 'Показать GIF'}
			>{gif.isActive ? 'Скрыть' : 'Показать'}</button
		>
		<button
			type="button"
			class="flex h-6 items-center justify-center rounded-md border border-destructive/40 text-destructive hover:bg-destructive/10 disabled:opacity-40"
			onclick={() => ondelete(gif.id)}
			disabled={busy}
			aria-label="Удалить GIF"><Trash2 class="h-3 w-3" /></button
		>
	</div>
</div>
