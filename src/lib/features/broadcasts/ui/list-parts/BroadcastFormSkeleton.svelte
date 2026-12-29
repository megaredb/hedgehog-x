<script lang="ts">
	import { Skeleton } from '$lib/shared/ui/skeleton';
	import { strings } from '$lib/shared/constants';
</script>

<div class="space-y-6" role="status" aria-busy="true">
	<span class="sr-only">{strings.broadcasts.formDrawerLoading}</span>
	<div class="space-y-2">
		<Skeleton class="h-5 w-36" />
		<Skeleton class="h-4 w-full max-w-sm" />
	</div>
	<div class="grid gap-4 sm:grid-cols-2">
		<div class="space-y-2 sm:col-span-2">
			<Skeleton class="h-4 w-24" />
			<Skeleton class="h-10 w-full" />
		</div>
		<div class="space-y-2">
			<Skeleton class="h-4 w-28" />
			<Skeleton class="h-10 w-full" />
		</div>
		<div class="space-y-2">
			<Skeleton class="h-4 w-32" />
			<Skeleton class="h-10 w-full" />
		</div>
		<div class="space-y-2 sm:col-span-2">
			<Skeleton class="h-4 w-24" />
			<Skeleton class="h-24 w-full" />
		</div>
		<div class="space-y-2 sm:col-span-2">
			<Skeleton class="h-4 w-20" />
			<Skeleton class="h-28 w-full" />
		</div>
	</div>
</div>
