export interface SegmentedControlItem<T extends string = string> {
	value: T;
	label: string;
	title?: string;
	disabled?: boolean;
}
