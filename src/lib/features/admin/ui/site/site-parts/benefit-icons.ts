import { Bell, MessageCircle, Sparkles } from '@lucide/svelte';
import type { SiteBenefitIcon } from '$lib/shared/types';
import { adminStrings } from '$lib/shared/constants';

export const SITE_BENEFIT_ICONS = {
	bell: Bell,
	message: MessageCircle,
	sparkles: Sparkles
} as const;

export const SITE_BENEFIT_COLORS: Record<string, string> = {
	bell: 'bg-warning-500/10 text-warning-500',
	message: 'bg-success-500/10 text-success-500',
	sparkles: 'bg-violet-500/10 text-violet-500'
};

export const SITE_BENEFIT_OPTIONS: ReadonlyArray<{
	type: SiteBenefitIcon;
	label: string;
	icon: (typeof SITE_BENEFIT_ICONS)[SiteBenefitIcon];
	color: string;
}> = [
	{
		type: 'bell',
		label: adminStrings.benefitNotifications,
		icon: Bell,
		color: 'text-warning-500'
	},
	{
		type: 'message',
		label: adminStrings.benefitCommunity,
		icon: MessageCircle,
		color: 'text-success-500'
	},
	{
		type: 'sparkles',
		label: adminStrings.benefitExclusives,
		icon: Sparkles,
		color: 'text-violet-500'
	}
];
