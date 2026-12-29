/**
 * After a dialog closes, focus returns to its trigger. Bits UI's Tooltip opens on
 * that focus, bringing the tooltip back even though the pointer has left the trigger.
 * Swallow exactly that one focusin (capture phase) so the restored focus is kept but
 * the tooltip is not reopened. Any later hover or keyboard focus works normally.
 */
export function suppressTooltipOnFocusRestore(): void {
	if (typeof window === 'undefined') return;
	const stop = (event: FocusEvent) => {
		event.stopImmediatePropagation();
		cleanup();
	};
	const timer = setTimeout(() => cleanup(), 100);
	function cleanup() {
		clearTimeout(timer);
		window.removeEventListener('focus', stop, true);
	}
	window.addEventListener('focus', stop, true);
}
