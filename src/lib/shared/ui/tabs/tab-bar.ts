import type { LucideIcon } from '@lucide/svelte';

export type TabBarVariant = 'desktop' | 'mobile' | 'landscape';

export interface TabBarItem<T extends string = string> {
	value: T;
	label: string;
	icon?: LucideIcon;
	/** Optional size override for the icon in this specific tab. */
	iconClass?: string;
}

interface TabBarVariantClasses {
	list: string;
	tab: string;
	active: string;
	inactive: string;
	icon: string;
}

export const tabBarVariantClasses: Record<TabBarVariant, TabBarVariantClasses> = {
	desktop: {
		list: 'flex min-w-0 items-center gap-0.5',
		tab: 'rounded-lg px-2 py-1.5 text-[11px] font-medium transition',
		active: 'bg-muted text-foreground',
		inactive: 'text-muted-foreground hover:bg-muted/60',
		icon: ''
	},
	mobile: {
		list: 'flex min-w-0 flex-1 items-stretch gap-0.5 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
		tab: 'flex min-h-11 min-w-14 shrink-0 grow basis-14 flex-col items-center justify-center gap-0.5 rounded-lg px-1.5 py-1 text-xs leading-tight font-semibold whitespace-nowrap transition',
		active: 'bg-white/20',
		inactive: 'text-white/70 hover:bg-white/10',
		icon: 'h-4 w-4 shrink-0'
	},
	landscape: {
		list: 'flex shrink-0 items-center gap-0.5',
		tab: 'flex flex-1 items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-[8px] font-semibold transition',
		active: 'bg-muted text-foreground',
		inactive: 'text-muted-foreground hover:bg-muted/50',
		icon: 'h-3.5 w-3.5'
	}
};
