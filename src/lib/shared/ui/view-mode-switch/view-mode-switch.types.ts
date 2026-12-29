import type { TabIcon } from '$lib/shared/ui/tabs';

export interface ViewModeSwitchItem<T extends string = string> {
	value: T;
	label: string;
	icon?: TabIcon;
}
