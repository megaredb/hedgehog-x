import type { MomentProposalAction, MomentProposalStatus } from '$lib/entities/moment';
import { strings } from '$lib/shared/constants';

export interface MomentProposalCardData {
	id: string;
	title: string;
	note: string | null;
	timestampSeconds: number;
	status: MomentProposalStatus;
	action: MomentProposalAction;
	reviewComment: string | null;
	createdAt: string;
	reviewedAt: string | null;
	chapterNumber: number;
	chapterTitle: string;
	bookTitle: string;
	volumeTitle: string;
	illustration: {
		id: string;
		imageUrl: string;
		blurhash: string | null;
		caption: string | null;
	} | null;
	href: string | null;
}

export function proposalStatusLabel(status: string): string {
	if (status === 'approved') return strings.profile.momentStatusApproved;
	if (status === 'rejected') return strings.profile.momentStatusRejected;
	return strings.profile.momentStatusPending;
}

export function proposalStatusClass(status: string): string {
	if (status === 'approved') {
		return 'border-success-500/30 bg-success-500/10 text-success-600 dark:text-success-400';
	}
	if (status === 'rejected') {
		return 'border-destructive/30 bg-destructive/10 text-destructive';
	}
	return 'border-warning-500/30 bg-warning-500/10 text-warning-600 dark:text-warning-400';
}

export function momentActionLabel(action: string): string {
	return action === 'update'
		? strings.profileMoments.actionUpdateBadge
		: strings.profileMoments.actionCreateBadge;
}

export interface MomentProposalFilterFields {
	q?: string | null;
	status?: string | null;
	action?: string | null;
	sort?: string | null;
	pageSize?: string | number | null;
	createdFrom?: string | null;
	createdTo?: string | null;
}

/** Builds the filter query string in the order the moments form sends it. */
export function buildMomentProposalFilterSearch(fields: MomentProposalFilterFields): string {
	const params = new URLSearchParams();
	const q = String(fields.q ?? '').trim();
	if (q) params.set('q', q);
	for (const key of ['status', 'action', 'sort', 'pageSize'] as const) {
		const value = String(fields[key] ?? '');
		if (value) params.set(key, value);
	}
	if (fields.createdFrom) params.set('createdFrom', fields.createdFrom);
	if (fields.createdTo) params.set('createdTo', fields.createdTo);
	return params.toString();
}
