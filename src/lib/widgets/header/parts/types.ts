import type { LucideIcon } from '@lucide/svelte';

/** A single navigation link built by the AppNavigation container. */
export type NavLink = {
	href: string;
	label: string;
	icon: LucideIcon;
	active: boolean;
};

export type NavGroup = {
	links: NavLink[];
};

/** The subset of the session user the chrome presents. */
export type NavUser = {
	id: string;
	name: string;
	image?: string | null;
};

export type ThemeResolved = 'light' | 'dark';

export type BroadcastParticipant = {
	id: string;
	name: string;
	image: string | null;
	premium: boolean;
};

export type BroadcastInfo = {
	id: string;
	title: string;
	coverUrl: string | null;
	listeners: number;
	participants: BroadcastParticipant[];
	kind: string;
	scheduledStartAt: string;
	hostUserId?: string | null;
	hostName?: string | null;
	versionTitle?: string | null;
};

/**
 * Data-only projection of the sync store used by the header badges.
 * `show` mirrors syncStatus.showHeaderBadge; callers combine it with the session.
 */
export type SyncBadgeModel = {
	show: boolean;
	status: string;
	isSyncing: boolean;
	count: number;
	ariaLabel: string;
};

/** Everything AppNavigation derives from page state/stores for its panel parts. */
export type NavigationPanelModel = {
	groups: NavGroup[];
	user: NavUser | null;
	sessionPending: boolean;
	profileHref: string;
	homeHref: string;
	notificationsHref: string;
	subscriptionHref: string;
	settingsHref: string;
	syncHref: string;
	feedbackHref: string;
	adminHref: string;
	notificationsCount: number;
	notificationsBadgeText: string;
	notificationsAriaLabel: string;
	subscriptionActive: boolean;
	subscriptionLifetime: boolean;
	premiumUntil: string;
	theme: ThemeResolved;
	onToggleTheme: () => void;
	isOnline: boolean;
	sync: SyncBadgeModel;
	settingsActive: boolean;
	showAdmin: boolean;
	adminActive: boolean;
	scheduledBroadcast: BroadcastInfo | null;
	scheduledBroadcastHref: string;
	liveBroadcast: BroadcastInfo | null;
	liveBroadcastHref: string;
	scheduledAtLabel: string;
	onLogout: () => void;
	onSearch: () => void;
	onStartGuide: () => void;
	guideVisible: boolean;
};
