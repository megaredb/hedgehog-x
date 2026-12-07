<script lang="ts">
	import { Bookmark as BookmarkIcon, Eye, EyeOff, Pencil, Share2, Trash2 } from '@lucide/svelte';
	import { Switch } from '$lib/components/ui/switch';
	import { formatDuration } from '$lib/utils/time';

	interface Bookmark {
		id: string;
		timestampSeconds: number;
		note: string | null;
	}

	interface SharedClip {
		isPublic: boolean;
	}

	interface Props {
		bookmarks: Bookmark[];
		showOnTimeline?: boolean;
		sharedClipFor: (bookmark: Bookmark) => SharedClip | null;
		onSeek: (bookmark: Bookmark) => void;
		onShare: (bookmark: Bookmark) => void;
		onTogglePublic: (bookmark: Bookmark) => void;
		onEdit: (bookmark: Bookmark) => void;
		onRemove: (bookmark: Bookmark) => void;
		status?: string | null;
		className?: string;
	}

	let {
		bookmarks,
		showOnTimeline = $bindable(false),
		sharedClipFor,
		onSeek,
		onShare,
		onTogglePublic,
		onEdit,
		onRemove,
		status = null,
		className = ''
	}: Props = $props();
</script>

<div class="hidden min-h-0 flex-1 flex-col overflow-y-auto p-4 {className}">
	<div class="flex items-center justify-between gap-2">
		<h2 class="text-sm font-bold">Закладки</h2>
		<label class="flex items-center gap-1.5 text-[10px] text-muted-foreground">
			На полосе
			<Switch bind:checked={showOnTimeline} aria-label="Показывать закладки на полосе прогресса" />
		</label>
	</div>
	<p class="mt-1 text-[10px] text-muted-foreground">
		Ваши закладки к этой главе. Слушатели видят их на полосе прогресса.
	</p>
	<div class="mt-3 space-y-1">
		{#each bookmarks as bookmark (bookmark.id)}
			{@const clip = sharedClipFor(bookmark)}
			<div class="flex items-start gap-2 rounded-lg border border-border/50 bg-muted/20 p-2">
				<button
					type="button"
					class="flex min-w-0 flex-1 items-center gap-2 text-left"
					onclick={() => onSeek(bookmark)}
					title="Перейти к закладке"
				>
					<BookmarkIcon class="h-3.5 w-3.5 shrink-0 text-primary" />
					<span class="shrink-0 font-mono text-[10px] text-muted-foreground"
						>{formatDuration(bookmark.timestampSeconds)}</span
					>
					<span class="truncate text-xs">{bookmark.note || 'Без заметки'}</span>
					{#if clip}
						<span
							class="shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-medium {clip.isPublic
								? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
								: 'bg-muted text-muted-foreground'}"
						>
							{clip.isPublic ? 'Ссылка активна' : 'Ссылка скрыта'}
						</span>
					{/if}
				</button>
				<div class="flex shrink-0 items-center gap-0.5">
					<button
						type="button"
						class="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
						onclick={() => onShare(bookmark)}
						title="Поделиться"
						aria-label="Поделиться закладкой"
					>
						<Share2 class="h-3.5 w-3.5" />
					</button>
					{#if clip}
						<button
							type="button"
							class="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
							onclick={() => onTogglePublic(bookmark)}
							title={clip.isPublic ? 'Скрыть публичный доступ' : 'Открыть публичный доступ'}
							aria-label={clip.isPublic ? 'Скрыть публичный доступ' : 'Открыть публичный доступ'}
						>
							{#if clip.isPublic}<Eye class="h-3.5 w-3.5" />{:else}<EyeOff
									class="h-3.5 w-3.5"
								/>{/if}
						</button>
					{/if}
					<button
						type="button"
						class="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
						onclick={() => onEdit(bookmark)}
						title="Изменить"
						aria-label="Изменить закладку"
					>
						<Pencil class="h-3.5 w-3.5" />
					</button>
					<button
						type="button"
						class="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
						onclick={() => onRemove(bookmark)}
						title="Удалить"
						aria-label="Удалить закладку"
					>
						<Trash2 class="h-3.5 w-3.5" />
					</button>
				</div>
			</div>
		{:else}
			<p class="py-8 text-center text-xs text-muted-foreground">
				Закладок пока нет. Добавьте их из плеера.
			</p>
		{/each}
	</div>
	{#if status}
		<p class="mt-2 text-[10px] text-muted-foreground">{status}</p>
	{/if}
</div>
