<script lang="ts">
	import { QrCode } from '@lucide/svelte';
	import { GramIcon } from '$lib/shared/ui/brand-icons';
	import {
		SupportCardActionIcon,
		SupportCardDecor,
		SupportCardEyebrow
	} from '$lib/features/support/ui/block-parts/card-kit';

	let { class: className = '' }: { class?: string } = $props();
</script>

<div
	class="relative aspect-[1.586/1] w-full overflow-hidden rounded-2xl bg-[image:var(--gradient-support-gram)] p-4 text-white shadow-[0_14px_35px_rgba(8,96,219,0.25)] sm:p-5 {className}"
>
	<SupportCardDecor />

	<div class="relative flex items-start justify-between gap-3">
		<div class="flex items-center gap-2.5">
			<GramIcon size={30} />
			<p class="text-xl font-extrabold tracking-tight sm:text-2xl">GRAM</p>
		</div>
		<SupportCardActionIcon>
			<QrCode class="h-5 w-5" />
		</SupportCardActionIcon>
	</div>

	<div class="absolute inset-x-4 bottom-4 sm:inset-x-5 sm:bottom-5">
		<SupportCardEyebrow>TELEGRAM</SupportCardEyebrow>
	</div>
</div>
