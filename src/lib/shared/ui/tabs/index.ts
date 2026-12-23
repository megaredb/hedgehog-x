import Content from '$lib/shared/ui/tabs/tabs-content.svelte';
import Trigger from '$lib/shared/ui/tabs/tabs-trigger.svelte';
import Root from '$lib/shared/ui/tabs/tabs.svelte';
import List, { tabsListVariants, type TabsListVariant } from '$lib/shared/ui/tabs/tabs-list.svelte';
import TabBar from '$lib/shared/ui/tabs/tab-bar.svelte';
import {
	tabBarVariantClasses,
	type TabBarItem,
	type TabBarVariant
} from '$lib/shared/ui/tabs/tab-bar';

export {
	Root,
	Content,
	List,
	Trigger,
	TabBar,
	tabBarVariantClasses,
	type TabBarItem,
	type TabBarVariant,
	tabsListVariants,
	type TabsListVariant,
	//
	Root as Tabs,
	Content as TabsContent,
	List as TabsList,
	Trigger as TabsTrigger
};
