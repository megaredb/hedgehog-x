<script lang="ts">
	import { resolve } from '$app/paths';
	import { Button } from '$lib/components/ui/button';
	import { formatDuration } from '$lib/utils/time';

	interface Props {
		mode: 'auth' | 'subscribe';
		broadcast: {
			id: string;
			title: string;
			coverUrl: string | null;
			bookTitle: string;
			volumeTitle: string;
			chapterTitle: string;
			hostName: string | null;
			durationSeconds: number;
		};
		kind: string;
	}

	let { mode, broadcast, kind }: Props = $props();
</script>

<div class="relative z-10 flex h-full items-center justify-center overflow-y-auto p-3 sm:p-6">
	<div
		class="grid w-full max-w-3xl overflow-hidden rounded-3xl border border-white/15 bg-[#120d0d]/90 shadow-2xl backdrop-blur-xl md:grid-cols-[260px_minmax(0,1fr)]"
	>
		<div class="relative h-44 md:h-auto">
			<img
				src={broadcast.coverUrl ?? '/logo.webp'}
				alt={broadcast.title}
				class="h-full w-full object-cover"
			/>
			<div
				class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent md:bg-gradient-to-r"
			></div>
			<div class="absolute bottom-3 left-3 flex items-center gap-1.5">
				<span
					class="rounded-full px-2 py-0.5 text-[9px] font-bold tracking-wide uppercase {kind ===
					'live'
						? 'bg-red-600 text-white'
						: kind === 'scheduled'
							? 'bg-amber-500 text-amber-950'
							: 'bg-sky-600 text-white'}"
				>
					{kind === 'live' ? 'В эфире' : kind === 'scheduled' ? 'Скоро' : 'Запись'}
				</span>
				<span class="rounded-full bg-black/60 px-2 py-0.5 text-[9px] text-white">
					{formatDuration(broadcast.durationSeconds)}
				</span>
			</div>
		</div>
		<div class="p-5 text-white md:p-7">
			<p class="text-[10px] font-bold tracking-[0.14em] text-red-400 uppercase">
				Эфиры HEDGEHOG.INC
			</p>
			<h1 class="mt-2 text-xl font-bold md:text-2xl">
				{#if mode === 'auth'}
					{kind === 'published'
						? 'Войдите, чтобы смотреть запись эфира'
						: 'Войдите, чтобы слушать эфир'}
				{:else}
					{kind === 'published' ? 'Запись эфира доступна подписчикам' : 'Эфир доступен подписчикам'}
				{/if}
			</h1>
			<p class="mt-1.5 text-sm text-white/85">{broadcast.title}</p>
			<p class="mt-0.5 text-xs text-white/50">
				{broadcast.bookTitle} · {broadcast.volumeTitle} · {broadcast.chapterTitle}
			</p>
			{#if broadcast.hostName}
				<p class="mt-1 text-[11px] text-white/55">Ведёт: {broadcast.hostName}</p>
			{/if}
			<p class="mt-3 text-xs leading-relaxed text-white/60">
				{#if mode === 'auth'}
					{kind === 'published'
						? 'Войдите в аккаунт, чтобы смотреть запись эфира, иллюстрации по таймингу и обсуждение.'
						: 'Войдите в аккаунт, чтобы слушать эфир вместе с другими и писать в чат.'}
				{:else}
					{kind === 'published'
						? 'Записи эфиров, чат и дополнительные материалы открываются с активной подпиской.'
						: 'Трансляции, записи и чат доступны подписчикам. Оформите подписку, чтобы присоединиться.'}
				{/if}
			</p>
			<div class="mt-4 flex flex-wrap gap-2">
				{#if mode === 'auth'}
					<Button
						href={resolve('/auth') + '?from=' + encodeURIComponent('/broadcasts/' + broadcast.id)}
					>
						Войти и слушать
					</Button>
					<Button
						variant="outline"
						class="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
						href={resolve('/subscription')}>О подписке</Button
					>
				{:else}
					<Button href={resolve('/subscription')}>Оформить подписку</Button>
				{/if}
			</div>
			<p class="mt-3 text-xs text-white/70">Подписка открывает эфиры, записи эфиров и чат.</p>
		</div>
	</div>
</div>
