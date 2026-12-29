<script lang="ts">
	import { notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import { normalizeAdBannerText, type AdBannerTextField } from '../ads-helpers';

	interface Props {
		field: AdBannerTextField;
		value: string;
		placeholder: string;
		/** Accessible name; defaults to the placeholder. */
		ariaLabel?: string;
		tag?: 'h3' | 'p' | 'span';
		class?: string;
		onCommit: (value: string) => void;
	}

	let {
		field,
		value,
		placeholder,
		ariaLabel = placeholder,
		tag = 'span',
		class: className = '',
		onCommit
	}: Props = $props();

	function editableText(node: HTMLElement, current: string) {
		node.textContent = current;
		return {
			update(next: string) {
				if (document.activeElement !== node && node.textContent !== next) {
					node.textContent = next;
				}
			}
		};
	}

	function commit(event: Event) {
		const node = event.currentTarget as HTMLElement;
		const next = normalizeAdBannerText(field, node.textContent ?? '');
		if (next === value) return;
		onCommit(next);
		notifyAutosave(node);
	}
</script>

<svelte:element
	this={tag}
	contenteditable="true"
	data-placeholder={placeholder}
	aria-label={ariaLabel}
	use:editableText={value}
	oninput={commit}
	onblur={commit}
	class={className}
></svelte:element>

<style>
	[contenteditable][data-placeholder]:empty::before {
		content: attr(data-placeholder);
		opacity: 0.5;
		pointer-events: none;
	}
	[contenteditable]:focus {
		outline: 2px dashed var(--color-ring);
		outline-offset: 3px;
		border-radius: 4px;
	}
</style>
