<script lang="ts">
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Card, CardContent, CardHeader, CardTitle } from '$lib/shared/ui/card';
	import { Plus } from '@lucide/svelte';
	import ReactionEmojiChip from './ReactionEmojiChip.svelte';

	interface Props {
		emojis: string[];
		busy: boolean;
		/** Bound so a half-typed emoji survives switching asset tabs. */
		value?: string;
		/** Returns true when the emoji was stored and the input should be cleared. */
		onadd: (emoji: string) => Promise<boolean>;
		onremove: (emoji: string) => void;
	}

	let { emojis, busy, value = $bindable(''), onadd, onremove }: Props = $props();

	async function addEmoji() {
		const emoji = value.trim();
		if (!emoji) return;
		if (await onadd(emoji)) value = '';
	}
</script>

<Card>
	<CardHeader><CardTitle>Эмодзи для реакций</CardTitle></CardHeader>
	<CardContent class="space-y-4">
		<p class="text-xs text-muted-foreground">
			Первые семь идут в быстрый ряд под сообщением, остальные — в раскрытом пикере.
		</p>
		<div class="flex flex-wrap gap-1.5">
			{#each emojis as emoji (emoji)}
				<ReactionEmojiChip {emoji} {busy} {onremove} />
			{/each}
		</div>
		<div class="flex max-w-sm gap-2">
			<Input
				bind:value
				placeholder="Например, 🔥"
				aria-label="Новый эмодзи реакции"
				maxlength={16}
			/>
			<Button
				type="button"
				size="sm"
				onclick={() => void addEmoji()}
				disabled={busy || !value.trim()}
			>
				<Plus class="h-3.5 w-3.5" /> Добавить
			</Button>
		</div>
	</CardContent>
</Card>
