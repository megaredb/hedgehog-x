<script lang="ts">
	import { strings } from '$lib/shared/constants';

	let { groups = [], onShowQr }: { groups?: string[]; onShowQr?: () => void } = $props();
</script>

<div class="support-card-face support-card-face-back">
	<div class="flex min-h-0 flex-1 flex-col items-center justify-center">
		<div
			class="grid w-full grid-cols-3 gap-x-2 gap-y-2 px-5 text-center font-mono text-[16px] font-bold text-slate-800"
		>
			{#each groups as group, index (index)}
				<span class={index % 2 === 1 ? 'text-slate-400' : ''}>{group}</span>
			{/each}
		</div>
		<p class="mt-4 text-center text-[13px] font-semibold text-[#0878dc]">
			{strings.support.copiedCheck}
		</p>
	</div>
	<button
		type="button"
		class="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full bg-[#e9f3ff] px-5 py-2 text-[13px] font-semibold text-[#0878e2]"
		onclick={() => onShowQr?.()}
	>
		{strings.support.showQrBtn}
	</button>
</div>

<style>
	.support-card-face-back {
		transform: rotateY(180deg);
	}
</style>
