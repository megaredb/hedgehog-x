/**
 * Opens a manual popover before measuring it: top-layer placement escapes the
 * player's overflow/transform clipping in Safari. Until the popover is open the
 * element is `display:none`, so measuring first would always report zero.
 */
export function measureSeekTooltip(element: HTMLElement): number {
	if (typeof element.showPopover === 'function' && !element.matches(':popover-open')) {
		try {
			element.showPopover();
		} catch {
			// Older browsers without the Popover API still render the fixed tooltip.
		}
	}
	return element.getBoundingClientRect().width;
}
