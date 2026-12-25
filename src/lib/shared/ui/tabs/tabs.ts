import type { Component } from 'svelte';

export type TabIcon = Component<{ class?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

export interface TabItem<T extends string = string> {
	value: T;
	label: string;
	icon?: TabIcon;
	count?: number | null;
	/** If present, the tab renders as a link instead of a button. */
	href?: string;
	title?: string;
	active?: boolean;
}

/** Direction of the icon/label pair inside a tab. */
export type TabsOrientation = 'horizontal' | 'vertical';
