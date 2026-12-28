import type { Snippet } from 'svelte';

export type MobilePresentation = 'replace' | 'stack' | 'modal';
export type DesktopPresentation = 'tab' | 'modal' | 'inline';

/**
 * Navigation capabilities offered to every level's content snippet.
 * Content stays independent: it receives only callbacks, never drawer/modal imports.
 */
export interface NavApi {
	push: (id: string) => void;
	back: () => void;
	close: () => void;
	openModal: (id: string) => void;
	/** Marks the flow dirty after a manual form edit (never after a sub-level pick). */
	setDirty: (dirty: boolean) => void;
	/** Selects a root step directly (desktop stepper). */
	select: (id: string) => void;
	/** True while the given level is the visible one (or sits on top as a modal). */
	isActive: (id: string) => boolean;
}

export interface NavItem {
	id: string;
	title: string;
	description?: string;
	content: Snippet<[NavApi]>;
	/** Optional action footer (pinned by default in the mobile drawer). */
	footer?: Snippet<[NavApi]>;
	isRoot?: boolean;
	/** Optional desktop/mobile modal width class. */
	widthClass?: string;
	mobile?: {
		presentation: MobilePresentation;
		/** Disables swipe-down dismissal for this level. */
		disableSwipeClose?: boolean;
		/** auto (content-driven, capped) or full viewport-height drawer. Default: auto. */
		height?: 'auto' | 'full';
		/** Whether the header shows the close button. Default: true. */
		showCloseButton?: boolean;
		/** Pin the footer outside the scroll body. Default: true. */
		stickyFooter?: boolean;
	};
	desktop?: {
		presentation: DesktopPresentation;
	};
}

export interface NavCloseConfirmation {
	title: string;
	description: string;
	confirmLabel: string;
	cancelLabel: string;
}
