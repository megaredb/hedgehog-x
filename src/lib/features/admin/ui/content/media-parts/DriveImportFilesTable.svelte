<script lang="ts">
	import { Badge } from '$lib/shared/ui/badge';
	import { Input } from '$lib/shared/ui/input';
	import { adminStrings } from '$lib/shared/constants';
	import { DRIVE_IMPORT_TITLE_MAX } from '$lib/entities/drive';
	import { formatBytes } from '$lib/shared/lib/utils';
	import { parseChapterNumber, type ExistingChapterOption, type ImportRow } from './drive-import';

	interface Props {
		rows: ImportRow[];
		existingByNumber: Map<number, ExistingChapterOption>;
		audioMaxBytes: number;
		busy: boolean;
		onToggle: (fileId: string, enabled: boolean) => void;
		onChapterInput: (fileId: string, value: string) => void;
		onTitleInput: (fileId: string, value: string) => void;
	}

	let {
		rows,
		existingByNumber,
		audioMaxBytes,
		busy,
		onToggle,
		onChapterInput,
		onTitleInput
	}: Props = $props();
</script>

<div class="overflow-x-auto rounded-lg border border-border/60">
	<table class="w-full min-w-[720px] text-xs">
		<thead class="bg-muted/40 text-left text-[11px] text-muted-foreground">
			<tr>
				<th class="w-8 p-2"></th>
				<th class="w-20 p-2">{adminStrings.driveImportTableChapter}</th>
				<th class="p-2">{adminStrings.driveImportTableTitle}</th>
				<th class="p-2">{adminStrings.driveImportTableFile}</th>
				<th class="w-36 p-2">{adminStrings.driveImportTableAction}</th>
			</tr>
		</thead>
		<tbody>
			{#each rows as row (row.fileId)}
				{@const parsed = parseChapterNumber(row.chapterNumberText)}
				{@const conflict = parsed !== null ? existingByNumber.get(parsed) : undefined}
				{@const tooLarge = row.size > audioMaxBytes}
				<tr class="border-t border-border/50 align-top">
					<td class="p-2">
						<input
							type="checkbox"
							class="mt-1 h-4 w-4 rounded border-input accent-primary"
							aria-label={adminStrings.driveImportSelectAria + ': ' + row.name}
							checked={row.enabled}
							onchange={(event) => onToggle(row.fileId, event.currentTarget.checked)}
							disabled={busy || tooLarge || parsed === null}
						/>
					</td>
					<td class="p-2">
						<Input
							value={row.chapterNumberText}
							oninput={(event) =>
								onChapterInput(row.fileId, (event.currentTarget as HTMLInputElement).value)}
							aria-label={adminStrings.driveImportNumberAria}
							aria-invalid={parsed === null || undefined}
							disabled={busy}
							inputmode="numeric"
							class="h-8 w-16 font-mono text-xs"
						/>
					</td>
					<td class="p-2">
						<Input
							value={conflict ? conflict.title : row.title}
							oninput={(event) =>
								onTitleInput(row.fileId, (event.currentTarget as HTMLInputElement).value)}
							aria-label={adminStrings.driveImportTitleAria}
							placeholder={adminStrings.driveImportTitlePlaceholder}
							maxlength={DRIVE_IMPORT_TITLE_MAX}
							disabled={busy || Boolean(conflict)}
							class="h-8 min-w-[220px] text-xs"
						/>
					</td>
					<td class="p-2">
						<p class="max-w-[280px] text-[11px] leading-snug break-words">{row.name}</p>
						<p class="mt-0.5 text-[11px] text-muted-foreground">
							{formatBytes(row.size)}
							{#if tooLarge}
								<span class="text-destructive"> · {adminStrings.driveImportFileTooLarge}</span>
							{/if}
						</p>
					</td>
					<td class="p-2">
						{#if parsed === null}
							<span class="text-[11px] text-destructive">
								{adminStrings.driveImportErrorNumber}
							</span>
						{:else if conflict}
							<Badge variant="outline" class="text-[10px] text-warning-600 dark:text-warning-400">
								{adminStrings.driveImportActionUpdate}
							</Badge>
						{:else}
							<Badge variant="secondary" class="text-[10px]">
								{adminStrings.driveImportActionNew}
							</Badge>
						{/if}
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>
