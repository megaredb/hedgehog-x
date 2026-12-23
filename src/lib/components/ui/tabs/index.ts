import Content from './tabs-content.svelte';
import Trigger from './tabs-trigger.svelte';
import Root from './tabs.svelte';
import List, { tabsListVariants, type TabsListVariant } from './tabs-list.svelte';
import TabBar from './tab-bar.svelte';
import { tabBarVariantClasses, type TabBarItem, type TabBarVariant } from './tab-bar';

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
