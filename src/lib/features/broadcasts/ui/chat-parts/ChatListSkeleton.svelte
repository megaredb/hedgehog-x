<div
	class="pointer-events-none absolute inset-0 flex flex-col justify-end gap-2 px-3 py-3"
	aria-hidden="true"
>
	{#each [72, 56, 84, 64, 48] as width, index (index)}
		<div class="flex items-start gap-2">
			<div class="h-8 w-8 shrink-0 animate-pulse rounded-full bg-muted"></div>
			<div class="h-12 animate-pulse rounded-2xl bg-muted" style={`width: ${width}%`}></div>
		</div>
	{/each}
</div>
