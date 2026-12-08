import type { Action } from 'svelte/action';

interface AutosaveOptions {
	delay?: number;
	enabled?: boolean;
}

/**
 * Form-level completion signal. `use:enhance` never tells anyone when its
 * request settled, and this action cannot observe the fetch. So the guard is
 * released by an explicit `autosave-done` event when a caller sends one, and by
 * a watchdog otherwise — a stuck in-flight flag silently killed autosave after
 * the first save, which read as "the field only persists on blur".
 */
const SETTLE_TIMEOUT_MS = 2500;

/**
 * Debounced form submission for admin editors. The action never runs on mount;
 * the first user edit arms it. Server actions keep all validation.
 */
export const autosave: Action<HTMLFormElement, AutosaveOptions | undefined> = (node, options) => {
	let opts: AutosaveOptions = { delay: 900, enabled: true, ...(options ?? {}) };
	let timer: ReturnType<typeof setTimeout> | undefined;
	let settleTimer: ReturnType<typeof setTimeout> | undefined;
	let busy = false;
	let dirtyWhileBusy = false;
	let armed = false;

	function finish() {
		busy = false;
		clearTimeout(settleTimer);
		if (dirtyWhileBusy) {
			dirtyWhileBusy = false;
			schedule();
		}
	}

	function submit() {
		if (!opts.enabled || !armed) return;
		if (busy) {
			dirtyWhileBusy = true;
			return;
		}
		if (!node.checkValidity()) {
			node.reportValidity();
			return;
		}
		busy = true;
		clearTimeout(settleTimer);
		settleTimer = setTimeout(finish, SETTLE_TIMEOUT_MS);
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

	node.addEventListener('input', onInput);
	node.addEventListener('change', onInput);
	node.addEventListener('submit', () => {
		busy = true;
		clearTimeout(timer);
	});
	node.addEventListener('autosave-done', finish);

	return {
		update(next) {
			opts = { delay: 900, enabled: true, ...(next ?? {}) };
			if (!opts.enabled) {
				clearTimeout(timer);
				clearTimeout(settleTimer);
				busy = false;
				dirtyWhileBusy = false;
				armed = false;
			}
		},
		destroy() {
			clearTimeout(timer);
			clearTimeout(settleTimer);
			node.removeEventListener('input', onInput);
			node.removeEventListener('change', onInput);
			node.removeEventListener('autosave-done', finish);
		}
	};
};

/**
 * Tells a form guarded by `use:autosave` that its model changed without an
 * input event: adding/removing rows, picking an image, drag-and-drop reorder.
 * Without this, structural edits were never persisted (the form was only
 * submitted when some input happened to fire a change).
 */
export function notifyAutosave(target: EventTarget | null | undefined): void {
	if (!(target instanceof Element)) return;
	target.dispatchEvent(new Event('input', { bubbles: true }));
}
