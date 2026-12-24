<script lang="ts">
	import BroadcastComposerAttachments from '$lib/features/broadcasts/ui/BroadcastComposerAttachments.svelte';
	import { ATTACHMENT_HANDLERS, ILLUSTRATIONS, MOMENTS, isIllustrationRevealed } from './fixtures';

	type AttachmentKind = 'reply' | 'link' | 'illustrations' | 'moments' | 'mixed';

	let { kind }: { kind: AttachmentKind } = $props();

	const hasAll = $derived(kind === 'mixed');
</script>

<div
	class="w-[440px] rounded-2xl border border-border/50 bg-card/90 p-3 text-card-foreground shadow-sm"
	data-attachments-kind={kind}
>
	<BroadcastComposerAttachments
		{...ATTACHMENT_HANDLERS}
		replyTo={kind === 'reply' || hasAll
			? {
					name: 'Марк',
					body: 'Добро пожаловать в эфир! Читаем главу 7 — «Тихий океан».'
				}
			: null}
		pendingLink={kind === 'link' || hasAll ? 'https://boosty.to/hedgehog' : null}
		pendingPreview={kind === 'link' || hasAll ? { image: '/img/overlord.webp' } : null}
		pendingIllustrations={kind === 'illustrations' || hasAll
			? [ILLUSTRATIONS[1], ILLUSTRATIONS[3]]
			: []}
		pendingMoments={kind === 'moments' || hasAll ? [MOMENTS[0], MOMENTS[2]] : []}
		timingIllustrations={true}
		isRevealed={isIllustrationRevealed}
	/>
</div>
