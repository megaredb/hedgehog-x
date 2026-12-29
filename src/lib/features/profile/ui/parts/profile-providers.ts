export interface LinkedProviderAccount {
	providerId: string;
	accountId: string;
}

export interface ProviderLinkInfo {
	linked: boolean;
	accountId: string | null;
	isLast: boolean;
}

export interface ProviderActionLabels {
	unavailableOffline: string;
	cannotUnlinkLast: string;
	unlinkBtn: string;
	linkBtn: string;
}

export interface ProviderActionState {
	action: 'link' | 'unlink';
	disabled: boolean;
	title: string;
}

const UNLINKED: ProviderLinkInfo = { linked: false, accountId: null, isLast: false };

/** Linked-account lookup for one provider, keeping the page's first-match semantics. */
export function getProviderLinkInfo(
	accounts: readonly LinkedProviderAccount[],
	providerId: string
): ProviderLinkInfo {
	const account = accounts.find((item) => item.providerId === providerId);
	if (!account) return { ...UNLINKED };
	return {
		linked: true,
		accountId: account.accountId,
		isLast: accounts.length <= 1
	};
}

/** The only provider-linked action button state: link, unlink or unlink disabled as the last one. */
export function getProviderActionState({
	online,
	pending,
	link,
	labels
}: {
	online: boolean;
	pending: boolean;
	link: ProviderLinkInfo;
	labels: ProviderActionLabels;
}): ProviderActionState {
	if (link.linked) {
		return {
			action: 'unlink',
			disabled: pending || link.isLast || !online,
			title: !online
				? labels.unavailableOffline
				: link.isLast
					? labels.cannotUnlinkLast
					: labels.unlinkBtn
		};
	}
	return {
		action: 'link',
		disabled: pending || !online,
		title: !online ? labels.unavailableOffline : labels.linkBtn
	};
}
