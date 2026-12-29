<script lang="ts">
	import { deserialize, enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { invalidateAll } from '$app/navigation';
	import { Image as ImageIcon, Plus } from '@lucide/svelte';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import TimecodeInput from '$lib/shared/ui/TimecodeInput.svelte';
	import { BlurhashImage } from '$lib/shared/ui/common';
	import { preserveScroll, formatDuration } from '$lib/shared/lib/utils';
	import type { AdminIllustration } from '../types';
	import { momentSaveFailureMessage, studioTimecodeMax } from './chapter-timeline';

	interface Props {
		chapterId: string;
		versionId: string;
		currentTime: number;
		effectiveDuration: number;
		illustrations: AdminIllustration[];
		onToast: (kind: 'success' | 'error', text: string) => void;
	}

	let { chapterId, versionId, currentTime, effectiveDuration, illustrations, onToast }: Props =
		$props();

	let composer = $state<'none' | 'moment' | 'illustration'>('none');
	let quickMomentTitle = $state('');
	let quickMomentSeconds = $state(0);
	let quickSaving = $state(false);

	function openQuickMoment() {
		quickMomentSeconds = Math.floor(currentTime);
		quickMomentTitle = '';
		composer = 'moment';
	}

	function toggleIllustrationPicker() {
		composer = composer === 'illustration' ? 'none' : 'illustration';
	}

	async function pinIllustrationAtPlayhead(ill: AdminIllustration) {
		if (!chapterId || quickSaving) return;
		quickSaving = true;
		try {
			const form = new FormData();
			form.set('chapterId', chapterId);
			form.set('versionId', versionId);
			form.set('title', ill.caption?.trim() || 'Иллюстрация');
			form.set('timestampSeconds', String(Math.floor(currentTime)));
			form.set('illustrationId', ill.id);
			const res = await fetch('?/momentSave', { method: 'POST', body: form });
			const result = deserialize(await res.text());
			if (!res.ok || result.type !== 'success') {
				const err = result.type === 'failure' ? momentSaveFailureMessage(result.data) : undefined;
				onToast('error', err ?? 'Не удалось привязать иллюстрацию');
				return;
			}
			composer = 'none';
			onToast('success', 'Иллюстрация закреплена в таймлайне');
			await preserveScroll(() => invalidateAll());
		} finally {
			quickSaving = false;
		}
	}

	const momentSaveEnhance: SubmitFunction = () => {
		return async ({ result, update }) => {
			if (result.type === 'success') {
				await preserveScroll(() => update({ reset: false }));
				composer = 'none';
				quickMomentTitle = '';
				onToast('success', 'Момент сохранён');
			} else if (result.type === 'failure') {
				onToast('error', momentSaveFailureMessage(result.data) ?? 'Ошибка сохранения момента');
			}
		};
	};
</script>

<div class="flex flex-wrap items-center gap-2 border-t border-border/50 pt-3">
	<Button type="button" size="sm" variant="default" class="gap-1.5" onclick={openQuickMoment}>
		<Plus class="h-3.5 w-3.5" />
		Момент в {formatDuration(currentTime)}
	</Button>
	{#if illustrations.length > 0}
		<Button
			type="button"
			size="sm"
			variant="outline"
			class="gap-1.5"
			onclick={toggleIllustrationPicker}
		>
			<ImageIcon class="h-3.5 w-3.5" />
			Привязать иллюстрацию в {formatDuration(currentTime)}
		</Button>
	{/if}
</div>

{#if composer === 'moment'}
	<form
		method="POST"
		action="?/momentSave"
		use:enhance={momentSaveEnhance}
		class="grid gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 sm:grid-cols-[1fr_170px_auto]"
	>
		<input type="hidden" name="chapterId" value={chapterId} />
		<input type="hidden" name="versionId" value={versionId} />
		<input type="hidden" name="timestampSeconds" value={quickMomentSeconds} />
		<Input
			name="title"
			bind:value={quickMomentTitle}
			placeholder="Название момента (например: Встреча у реки)"
			maxlength={255}
			required
		/>
		<TimecodeInput
			value={quickMomentSeconds}
			max={studioTimecodeMax(effectiveDuration)}
			step={1}
			onchange={(sec) => (quickMomentSeconds = sec)}
		/>
		<div class="flex items-center gap-1.5">
			<Button type="submit" size="sm">Добавить</Button>
			<Button type="button" size="sm" variant="ghost" onclick={() => (composer = 'none')}>
				Отмена
			</Button>
		</div>
	</form>
{/if}

{#if composer === 'illustration'}
	<div class="space-y-2 rounded-lg border border-border/60 bg-muted/20 p-3">
		<p class="text-xs font-medium">
			Выберите иллюстрацию для вставки в {formatDuration(currentTime)}:
		</p>
		<div class="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-6">
			{#each illustrations as ill (ill.id)}
				<button
					type="button"
					disabled={quickSaving}
					class="group relative overflow-hidden rounded-lg border border-border/60 text-left transition hover:border-primary"
					onclick={() => void pinIllustrationAtPlayhead(ill)}
				>
					<div class="aspect-square w-full bg-muted">
						<BlurhashImage
							src={ill.imageUrl}
							blurhash={ill.blurhash}
							alt={ill.caption || 'Иллюстрация'}
							class="h-full w-full"
							loading="lazy"
						/>
					</div>
					{#if ill.caption}
						<p class="truncate p-1 text-[10px]">{ill.caption}</p>
					{/if}
				</button>
			{/each}
		</div>
	</div>
{/if}
