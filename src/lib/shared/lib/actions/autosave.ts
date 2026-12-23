import type { Action } from 'svelte/action';
import type { SubmitFunction } from '@sveltejs/kit';
import { preserveScroll } from '$lib/shared/lib/utils/preserve-scroll';

export type AutosaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'invalid' | 'error';

interface AutosaveOptions {
	delay?: number;
	enabled?: boolean;
	onStatusChange?: (status: AutosaveStatus) => void;
}

const DEFAULT_DELAY_MS = 900;
const SETTLE_TIMEOUT_MS = 10_000;

export function dispatchAutosaveDone(form: HTMLFormElement | null | undefined, ok = true): void {
	if (!form) return;
	form.dispatchEvent(new CustomEvent('autosave-done', { detail: { ok } }));
}

export function autosaveEnhance(
	after?: (result: { type: string }) => void | Promise<void>
): SubmitFunction {
	return ({ formElement }) => {
		return async ({ result, update }) => {
			try {
				await preserveScroll(() => update({ reset: false, invalidateAll: false }));
				await after?.(result);
			} finally {
				dispatchAutosaveDone(formElement, result.type === 'success');
			}
		};
	};
}

/**
 * Debounced form submission for lightweight admin editors (switches, flags).
 * Complex/composite editors should use explicit `dirtyForm` + Save button instead.
 */
export const autosave: Action<HTMLFormElement, AutosaveOptions | undefined> = (node, options) => {
	let opts: AutosaveOptions = { delay: DEFAULT_DELAY_MS, enabled: true, ...(options ?? {}) };
	let timer: ReturnType<typeof setTimeout> | undefined;
	let settleTimer: ReturnType<typeof setTimeout> | undefined;
	let busy = false;
	let dirtyWhileBusy = false;
	let armed = false;

	function emitStatus(status: AutosaveStatus) {
		opts.onStatusChange?.(status);
	}

	function finish(event?: Event) {
		const ok = event instanceof CustomEvent ? event.detail?.ok !== false : true;
		busy = false;
		clearTimeout(settleTimer);
		settleTimer = undefined;
		if (dirtyWhileBusy) {
			dirtyWhileBusy = false;
			emitStatus('dirty');
			schedule();
			return;
		}
		emitStatus(ok ? 'saved' : 'error');
	}

	function submit() {
		clearTimeout(timer);
		timer = undefined;
		if (!opts.enabled || !armed) return;
		if (busy) {
			dirtyWhileBusy = true;
			return;
		}
		// Never call reportValidity() while typing: silently skip invalid drafts.
		if (!node.checkValidity()) {
			emitStatus('invalid');
			return;
		}
		armed = false;
		busy = true;
		emitStatus('saving');
		clearTimeout(settleTimer);
		settleTimer = setTimeout(() => finish(), SETTLE_TIMEOUT_MS);
		node.requestSubmit();
	}

	function schedule() {
		if (!opts.enabled) return;
		armed = true;
		emitStatus('dirty');
		clearTimeout(timer);
		timer = setTimeout(submit, opts.delay ?? DEFAULT_DELAY_MS);
	}

	function onInput(event: Event) {
		const target = event.target as HTMLInputElement | null;
		if (target?.type === 'file' && !target.files?.length) return;
		schedule();
	}

	function onSubmit() {
		armed = false;
		busy = true;
		emitStatus('saving');
		clearTimeout(timer);
		timer = undefined;
		clearTimeout(settleTimer);
		settleTimer = setTimeout(() => finish(), SETTLE_TIMEOUT_MS);
	}

	node.addEventListener('input', onInput);
	node.addEventListener('change', onInput);
	node.addEventListener('submit', onSubmit);
	node.addEventListener('autosave-done', finish);

	return {
		update(next) {
			opts = { delay: DEFAULT_DELAY_MS, enabled: true, ...(next ?? {}) };
			if (!opts.enabled) {
				clearTimeout(timer);
				clearTimeout(settleTimer);
				timer = undefined;
				settleTimer = undefined;
				busy = false;
				dirtyWhileBusy = false;
				armed = false;
				emitStatus('idle');
			}
		},
		destroy() {
			const shouldFlush = Boolean(timer && armed && opts.enabled && !busy && node.checkValidity());
			clearTimeout(timer);
			clearTimeout(settleTimer);
			timer = undefined;
			settleTimer = undefined;
			if (shouldFlush) {
				try {
					node.requestSubmit();
				} catch {
					// Ignore if element is already detached from document.
				}
			}
			node.removeEventListener('input', onInput);
			node.removeEventListener('change', onInput);
			node.removeEventListener('submit', onSubmit);
			node.removeEventListener('autosave-done', finish);
		}
	};
};

interface DirtyFormOptions {
	enabled?: boolean;
	onDirtyChange?: (dirty: boolean) => void;
	onSaveShortcut?: () => void;
}

/**
 * Tracks unsaved edits on explicit-save admin forms and binds Ctrl/Cmd+S.
 */
export const dirtyForm: Action<HTMLFormElement, DirtyFormOptions | undefined> = (node, options) => {
	let opts: DirtyFormOptions = { enabled: true, ...(options ?? {}) };

	function markDirty(event: Event) {
		if (opts.enabled === false) return;
		const target = event.target as HTMLInputElement | null;
		if (target?.type === 'file' && !target.files?.length) return;
		opts.onDirtyChange?.(true);
	}

	function onKeydown(event: KeyboardEvent) {
		if (opts.enabled === false) return;
		if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
			event.preventDefault();
			if (opts.onSaveShortcut) opts.onSaveShortcut();
			else node.requestSubmit();
		}
	}

	node.addEventListener('input', markDirty);
	node.addEventListener('change', markDirty);
	node.addEventListener('keydown', onKeydown);

	return {
		update(next) {
			opts = { enabled: true, ...(next ?? {}) };
		},
		destroy() {
			node.removeEventListener('input', markDirty);
			node.removeEventListener('change', markDirty);
			node.removeEventListener('keydown', onKeydown);
		}
	};
};

/**
 * Tells a form guarded by `use:autosave` or `use:dirtyForm` that its model changed
 * without a native input event (adding/removing rows, picking media, focal drag).
 */
export function notifyAutosave(target: EventTarget | null | undefined): void {
	if (!(target instanceof Element)) return;
	target.dispatchEvent(new Event('input', { bubbles: true }));
}
