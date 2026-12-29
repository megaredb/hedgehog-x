import Root from '$lib/shared/ui/drawer/drawer.svelte';
import Content from '$lib/shared/ui/drawer/drawer-content.svelte';
import Description from '$lib/shared/ui/drawer/drawer-description.svelte';
import Overlay from '$lib/shared/ui/drawer/drawer-overlay.svelte';
import Footer from '$lib/shared/ui/drawer/drawer-footer.svelte';
import Header from '$lib/shared/ui/drawer/drawer-header.svelte';
import Title from '$lib/shared/ui/drawer/drawer-title.svelte';
import NestedRoot from '$lib/shared/ui/drawer/drawer-nested.svelte';
import Close from '$lib/shared/ui/drawer/drawer-close.svelte';
import Trigger from '$lib/shared/ui/drawer/drawer-trigger.svelte';
import Portal from '$lib/shared/ui/drawer/drawer-portal.svelte';
import BottomDrawer from '$lib/shared/ui/drawer/bottom-drawer.svelte';
import DrawerBase from '$lib/shared/ui/drawer/drawer-base.svelte';
import AdaptiveDrawerStack from '$lib/shared/ui/drawer/adaptive-drawer-stack.svelte';
import type { AdaptiveDrawerLayerView } from '$lib/shared/ui/drawer/adaptive-drawer-types';

export {
	Root,
	BottomDrawer,
	DrawerBase,
	AdaptiveDrawerStack,
	type AdaptiveDrawerLayerView,
	NestedRoot,
	Content,
	Description,
	Overlay,
	Footer,
	Header,
	Title,
	Trigger,
	Portal,
	Close,

	//
	Root as Drawer,
	NestedRoot as DrawerNestedRoot,
	Content as DrawerContent,
	Description as DrawerDescription,
	Overlay as DrawerOverlay,
	Footer as DrawerFooter,
	Header as DrawerHeader,
	Title as DrawerTitle,
	Trigger as DrawerTrigger,
	Portal as DrawerPortal,
	Close as DrawerClose
};

export type { BottomDrawerVariant } from '$lib/shared/ui/drawer/drawer-variant';
