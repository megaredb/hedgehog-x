<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import * as Dialog from '$lib/shared/ui/dialog/index.js';
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { Button } from '$lib/shared/ui/button';
	import { Input } from '$lib/shared/ui/input';
	import { Label } from '$lib/shared/ui/label';
	import { adminToast } from '$lib/features/admin/ui/toast.svelte';
	import type { MediaLibraryFile } from '$lib/shared/types';

	interface Props {
		open?: boolean;
		file: MediaLibraryFile | null;
		onupdated: (file: MediaLibraryFile) => void;
		modal?: boolean;
		portalProps?: ComponentProps<typeof Dialog.Portal>;
	}

	let { open = $bindable(false), file, onupdated, modal = true, portalProps }: Props = $props();

	let editName = $state('');
	let editAlt = $state('');
	let editTags = $state('');
	let editSaving = $state(false);

	$effect(() => {
		if (open && file) {
			editName = file.name;
			editAlt = file.alt ?? '';
			editTags = (file.tags ?? []).join(', ');
		}
	});

	async function saveMetadata(event: SubmitEvent) {
		event.preventDefault();
		if (!file?.id || editSaving) return;
		editSaving = true;
		try {
			const res = await fetch(`/api/admin/r2/files/${file.id}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					originalName: editName.trim(),
					alt: editAlt.trim() || null,
					tags: editTags
				})
			});
			const payload = await res.json().catch(() => null);
			if (!res.ok) throw new Error(payload?.message ?? 'Не удалось обновить метаданные');
			const updated = payload.file as MediaLibraryFile;
			onupdated(updated);
			open = false;
			adminToast.success('Метаданные обновлены');
		} catch (e) {
			adminToast.error(e instanceof Error ? e.message : 'Ошибка сохранения');
		} finally {
			editSaving = false;
		}
	}
</script>

<BaseModal
	bind:open
	title="Метаданные медиафайла"
	description={file?.key ?? ''}
	widthClass="sm:max-w-lg"
	{modal}
	{portalProps}
>
	{#if file}
		<form class="space-y-3" onsubmit={saveMetadata}>
			<div class="space-y-1">
				<Label for="media-edit-name" class="text-xs">Название файла</Label>
				<Input id="media-edit-name" bind:value={editName} maxlength={255} required />
			</div>
			<div class="space-y-1">
				<Label for="media-edit-alt" class="text-xs">Описание / Alt-текст</Label>
				<Input
					id="media-edit-alt"
					bind:value={editAlt}
					maxlength={500}
					placeholder="Описание для поиска и доступности"
				/>
			</div>
			<div class="space-y-1">
				<Label for="media-edit-tags" class="text-xs">Теги (через запятую)</Label>
				<Input id="media-edit-tags" bind:value={editTags} placeholder="обложка, том 3, арт" />
			</div>
			{#if file.usedIn?.length}
				<div class="rounded-lg border border-border/50 bg-muted/20 p-2.5">
					<p class="text-xs font-medium">Где используется ({file.usedIn.length}):</p>
					<ul class="mt-1 max-h-28 space-y-1 overflow-y-auto text-[11px] text-muted-foreground">
						{#each file.usedIn as usage (usage.kind + ':' + usage.id + ':' + usage.label)}
							<li>• {usage.label}</li>
						{/each}
					</ul>
				</div>
			{:else}
				<p class="text-[11px] text-muted-foreground">
					Файл сейчас не привязан ни к одному объекту контента или настройки.
				</p>
			{/if}
			<div class="flex justify-end gap-2 pt-2">
				<Button type="button" variant="outline" onclick={() => (open = false)}>Отмена</Button>
				<Button type="submit" loading={editSaving} disabled={editSaving}>
					{editSaving ? 'Сохранение…' : 'Сохранить'}
				</Button>
			</div>
		</form>
	{/if}
</BaseModal>
