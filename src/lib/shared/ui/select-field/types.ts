import type { Component } from 'svelte';

export type SelectFieldOption = {
	value: string;
	label: string;
	disabled?: boolean;
};

export type SelectFieldOptionGroup = {
	label: string;
	options: SelectFieldOption[];
};

export type SelectFieldIcon = Component<{
	class?: string;
	'aria-hidden'?: boolean | 'true' | 'false';
}>;

export interface SelectFieldProps {
	icon: SelectFieldIcon;
	value?: string;
	options?: SelectFieldOption[];
	groups?: SelectFieldOptionGroup[];
	placeholder?: string;
	id?: string;
	name?: string;
	required?: boolean;
	disabled?: boolean;
	ariaLabel?: string;
	ariaLabelledby?: string;
	/** Layout-only: the trigger keeps the same visual style everywhere. */
	width?: 'auto' | 'full';
	/** Optional z-layer overrides for SelectField's mobile BottomDrawer. */
	drawerClass?: string;
	drawerOverlayClass?: string;
	onValueChange?: (value: string) => void;
}
