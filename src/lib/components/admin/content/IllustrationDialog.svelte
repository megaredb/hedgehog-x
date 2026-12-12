<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { untrack } from 'svelte';
	import BaseModal from '$lib/components/overlay/BaseModal.svelte';
	import ImageField from './ImageField.svelte';
	import IllustrationTimingEditor from './IllustrationTimingEditor.svelte';
	import { autosave } from '$lib/actions/autosave';
	import { preserveScroll } from '$lib/utils/preserve-scroll';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { TriangleAlert } from '@lucide/svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import type { AdminChapterOption, AdminIllustration } from './types';

	interface Props {
		illustration?: AdminIllustration | null;
		volumeId: string;
		nextSortOrder: number;
		chapters?: AdminChapterOption[];
		timings?: Array<{ chapterId: string; showAtSeconds: number }>;
		onClose: () => void;
		onSaved: (illustrationId: string) => void;
		onToast: (kind: 'success' | 'error', text: string) => void;
	}

	let {
		illustration = null,
		volumeId,
		nextSortOrder,
		chapters = [],
		timings = [],
		onClose,
		onSaved,
		onToast
	}: Props = $props();

	let open = $state(true);
	let pending = $state(false);
	let timingsInput = $state<HTMLInputElement | null>(null);
	let error = $state('');
	const isEditing = $derived(Boolean(illustration));
	const chapterById = $derived(new SvelteMap(chapters.map((chapter) => [chapter.id, chapter])));
	interface TimingRow {
		chapterId: string;
		seconds: string;
	}
	let timingRows = $state<TimingRow[]>(
		untrack(() =>
			timings
				.filter((timing) => chapters.some((chapter) => chapter.id === timing.chapterId))
				.map((timing) => ({
					chapterId: timing.chapterId,
					seconds: String(timing.showAtSeconds)
				}))
		)
	);
	const timingJson = $derived(
		JSON.stringify(
			timingRows
				.filter((row) => row.chapterId && chapterById.has(row.chapterId))
				.map((row) => ({
					chapterId: row.chapterId,
					showAtSeconds: Math.max(0, Math.floor(Number(row.seconds) || 0))
				}))
		)
	);

	const submit: SubmitFunction = () => {
		pending = true;
		error = '';
		return async ({ result, update }) => {
			pending = false;
			if (result.type === 'success') {
				const data = result.data as { illustrationId?: string } | undefined;
				// Autosave must not refetch the whole admin page: that repaint moved
				// the scroll position and disturbed the open dialog on every keystroke.
				await preserveScroll(() => update({ reset: false, invalidateAll: !isEditing }));
				if (isEditing) {
					onToast('success', 'Иллюстрация сохранена');
					return;
				}
				open = false;
				onToast('success', 'Иллюстрация добавлена');
				onSaved(data?.illustrationId ?? illustration?.id ?? '');
			} else if (result.type === 'failure') {
				const data = result.data as { error?: string } | undefined;
				error = data?.error ?? 'Не удалось сохранить иллюстрацию';
				onToast('error', error);
				await preserveScroll(() => update({ reset: false }));
			} else {
				error = 'Ошибка сервера. Попробуйте ещё раз.';
			}
		};
	};

	function close() {
		open = false;
		onClose();
	}
</script>

<BaseModal
	bind:open
	title={isEditing ? 'Редактировать иллюстрацию' : 'Новая иллюстрация'}
	description="Изображение в R2 · WebP + BlurHash"
	widthClass="sm:max-w-xl"
	onClose={close}
>
	<div class="min-h-0 space-y-4 pr-1">
		{#if error}
			<div
				class="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
				role="alert"
			>
				<TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" />
				<span>{error}</span>
			</div>
		{/if}

		<form
			method="POST"
			action="?/illustrationSave"
			enctype="multipart/form-data"
			use:enhance={submit}
			use:autosave={{ enabled: isEditing, delay: 1000 }}
			class="space-y-4"
		>
			<input type="hidden" name="volumeId" value={volumeId} />
			{#if isEditing}
				<input type="hidden" name="id" value={illustration?.id ?? ''} />
			{/if}

			<div class="grid gap-3 sm:grid-cols-3">
				<div class="space-y-1.5 sm:col-span-2">
					<Label for="illustration-caption" class="text-xs">Подпись</Label>
					<Input
						id="illustration-caption"
						name="caption"
						defaultValue={illustration?.caption ?? ''}
						maxlength={255}
						placeholder="Цветная вклейка / Персонажи"
					/>
				</div>
				<div class="space-y-1.5">
					<Label for="illustration-sort" class="text-xs">Порядок</Label>
					<Input
						id="illustration-sort"
						name="sortOrder"
						type="number"
						min="0"
						defaultValue={illustration?.sortOrder ?? nextSortOrder}
						class="font-mono text-xs"
					/>
					<p class="text-[11px] text-muted-foreground">
						Подставляется автоматически, можно изменить.
					</p>
				</div>
			</div>

			<ImageField
				urlField="imageUrl"
				value={illustration?.imageUrl ?? null}
				blurhash={illustration?.blurhash}
				label="Изображение иллюстрации"
				aspect="wide"
				hint="Изображение выбирается из R2 storage."
			/>

			<IllustrationTimingEditor
				{chapters}
				bind:timings={timingRows}
				onchange={() =>
					setTimeout(() => {
						timingsInput?.dispatchEvent(new Event('input', { bubbles: true }));
						timingsInput?.dispatchEvent(new Event('change', { bubbles: true }));
					}, 0)}
			/>
			<input bind:this={timingsInput} type="hidden" name="timings" value={timingJson} />
			<div class="flex items-center gap-2 pt-1">
				{#if !isEditing}
					<Button type="submit" class="flex-1" disabled={pending}>
						{pending ? 'Добавляем…' : 'Добавить иллюстрацию'}
					</Button>
				{/if}
				<Button type="button" variant="outline" class={isEditing ? 'ml-auto' : ''} onclick={close}>
					{isEditing ? 'Закрыть' : 'Отмена'}
				</Button>
			</div>
		</form>
	</div>
</BaseModal>
