<script lang="ts">
	import { HardDrive } from '@lucide/svelte';
	import { Spinner } from '$lib/shared/ui/spinner';
	import { adminStrings } from '$lib/shared/constants';

	let { loading, needsSync, search }: { loading: boolean; needsSync: boolean; search: string } =
		$props();
</script>

{#if loading}
	<div class="flex flex-col items-center justify-center gap-2 p-12 text-xs text-muted-foreground">
		<Spinner size="lg" label={adminStrings.r2LoadingFiles} showLabel class="flex-col gap-2" />
	</div>
{:else}
	<div class="flex flex-col items-center justify-center gap-2 p-12 text-center">
		<HardDrive class="h-8 w-8 text-muted-foreground/50" />
		<p class="text-sm font-medium">{adminStrings.r2FilesNotFound}</p>
		<p class="text-xs text-muted-foreground">
			{needsSync
				? 'Каталог ещё пуст. Нажмите «Синхронизировать R2», чтобы проиндексировать существующие файлы.'
				: search
					? adminStrings.r2TryOtherQuery
					: adminStrings.r2UploadFirstFile}
		</p>
	</div>
{/if}
