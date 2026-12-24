<script lang="ts">
	import { BitsConfig } from 'bits-ui';
	import type { Snippet } from 'svelte';

	type Size = 'compact' | 'default' | 'tall' | 'xl' | 'wide' | 'giant';

	let {
		id,
		size = 'default',
		children
	}: {
		/** Уникальный id кадра: он же цель портала диалога. */
		id: string;
		size?: Size;
		children: Snippet;
	} = $props();
</script>

<!--
	Реальный диалог монтируется в собственный кадр доски.
	BitsConfig.defaultPortalTo перенаправляет Dialog.Portal из document.body внутрь кадра:
	так открытые модалки остаются на холсте и не перекрывают весь экран.
	Компоненты с собственными portalProps (BaseModal, ConfirmModal, SupportCardModal)
	получают modal={false} из ModalGallery; их портал тоже ведёт в этот кадр.
-->
<div class="ub-inline-modal ub-live-modal ub-live-modal--{size}">
	<BitsConfig defaultPortalTo="#ub-modal-portal-{id}">
		<div id="ub-modal-portal-{id}" class="ub-modal-portal"></div>
		{@render children()}
	</BitsConfig>
</div>

<style>
	.ub-live-modal {
		box-sizing: border-box;
		border: 1px solid var(--border);
		background: var(--background);
	}
	.ub-live-modal--compact {
		width: 480px;
		height: 420px;
	}
	.ub-live-modal--tall {
		width: 620px;
		height: 760px;
	}
	.ub-live-modal--xl {
		width: 820px;
		height: 840px;
	}
	.ub-live-modal--wide {
		width: 1000px;
		height: 780px;
	}
	.ub-live-modal--giant {
		width: 1100px;
		height: 860px;
	}
	.ub-modal-portal {
		display: contents;
	}
</style>
