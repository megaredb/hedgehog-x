import Content from '$lib/shared/ui/select/select-content.svelte';
import GroupHeading from '$lib/shared/ui/select/select-group-heading.svelte';
import Group from '$lib/shared/ui/select/select-group.svelte';
import Item from '$lib/shared/ui/select/select-item.svelte';
import Label from '$lib/shared/ui/select/select-label.svelte';
import Portal from '$lib/shared/ui/select/select-portal.svelte';
import ScrollDownButton from '$lib/shared/ui/select/select-scroll-down-button.svelte';
import ScrollUpButton from '$lib/shared/ui/select/select-scroll-up-button.svelte';
import Separator from '$lib/shared/ui/select/select-separator.svelte';
import Trigger from '$lib/shared/ui/select/select-trigger.svelte';
import Value from '$lib/shared/ui/select/select-value.svelte';
import Root from '$lib/shared/ui/select/select.svelte';

export {
	Root,
	Group,
	Label,
	Item,
	Content,
	Trigger,
	Separator,
	ScrollDownButton,
	ScrollUpButton,
	GroupHeading,
	Portal,
	Value,
	//
	Root as Select,
	Group as SelectGroup,
	Label as SelectLabel,
	Item as SelectItem,
	Content as SelectContent,
	Trigger as SelectTrigger,
	Separator as SelectSeparator,
	ScrollDownButton as SelectScrollDownButton,
	ScrollUpButton as SelectScrollUpButton,
	GroupHeading as SelectGroupHeading,
	Portal as SelectPortal,
	Value as SelectValue
};
