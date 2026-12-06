import type { Action } from 'svelte/action';

interface AutosaveOptions {
	delay?: number;
	enabled?: boolean;
}

/**
 * Debounced form submission for admin editors. The action never runs on mount;
 * the first user edit arms it. Server actions keep all validation.
 */
export const autosave: Action<HTMLFormElement, AutosaveOptions | undefined> = (node, options) => {
	let opts: AutosaveOptions = { delay: 900, enabled: true, ...(options ?? {}) };
	let timer: ReturnType<typeof setTimeout> | undefined;
	let busy = false;
	let armed = false;

	function submit() {
		if (!opts.enabled || busy || !armed) return;
		if (!node.checkValidity()) {
			node.reportValidity();
			return;
		}
		busy = true;
		node.requestSubmit();
	}

	function schedule() {
		if (!opts.enabled) return;
		armed = true;
		clearTimeout(timer);
		timer = setTimeout(submit, opts.delay);
	}

	function onInput(event: Event) {
		const target = event.target as HTMLInputElement | null;
		if (target?.type === 'file' && !target.files?.length) return;
		schedule();
	}

	function onDone() {
		busy = false;
	}

	node.addEventListener('input', onInput);
	node.addEventListener('change', onInput);
	node.addEventListener('submit', () => {
		busy = true;
		clearTimeout(timer);
	});
	node.addEventListener('autosave-done', onDone);

	return {
		update(next) {
			opts = { delay: 900, enabled: true, ...(next ?? {}) };
			if (!opts.enabled) {
				clearTimeout(timer);
				busy = false;
				armed = false;
			}
		},
		destroy() {
			clearTimeout(timer);
			node.removeEventListener('input', onInput);
			node.removeEventListener('change', onInput);
			node.removeEventListener('autosave-done', onDone);
		}
	};
};
