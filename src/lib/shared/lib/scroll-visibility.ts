export type HeaderVisibilityInput = {
	pathname: string;
	scrollTop: number;
	delta: number;
	hidden: boolean;
};

/** Layout of the breadcrumb bar, consumed by the admin navbar below it. */
export type BreadcrumbChromeState = {
	hidden: boolean;
	top: number;
	height: number;
	elevated: boolean;
};

export const BREADCRUMB_CHROME_EVENT = 'hedgehog:breadcrumb-chrome';

/** The shared chrome surface for the mobile header, breadcrumbs and admin navbar. */
export const APP_CHROME_SURFACE_CLASS =
	'bg-background/80 text-foreground backdrop-blur-md transition-all duration-300 motion-reduce:transition-none';

/**
 * Scroll-hide state machine shared by the mobile header and the sticky
 * breadcrumb bar. The home showcase keeps its chrome visible, near the top it
 * shows, and only a 6px directional delta flips the state (small jitter keeps
 * the previous value).
 */
export function nextHeaderHidden({
	pathname,
	scrollTop,
	delta,
	hidden
}: HeaderVisibilityInput): boolean {
	if (pathname === '/') return false;
	if (scrollTop < 96) return false;
	if (delta > 6) return true;
	if (delta < -6) return false;
	return hidden;
}
