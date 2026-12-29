import Root from '$lib/shared/ui/tooltip/tooltip.svelte';
import Trigger from '$lib/shared/ui/tooltip/tooltip-trigger.svelte';
import Content from '$lib/shared/ui/tooltip/tooltip-content.svelte';
import Provider from '$lib/shared/ui/tooltip/tooltip-provider.svelte';
import Portal from '$lib/shared/ui/tooltip/tooltip-portal.svelte';

export {
	Root,
	Trigger,
	Content,
	Provider,
	Portal,
	//
	Root as Tooltip,
	Content as TooltipContent,
	Trigger as TooltipTrigger,
	Provider as TooltipProvider,
	Portal as TooltipPortal
};

export { suppressTooltipOnFocusRestore } from '$lib/shared/ui/tooltip/tooltip-suppression';
