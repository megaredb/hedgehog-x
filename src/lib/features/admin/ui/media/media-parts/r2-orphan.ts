import { formatBytes } from '$lib/shared/lib/utils';

export type OrphanScope = 'all' | 'user_uploads';

export interface OrphanSampleKey {
	key: string;
	size: number;
	lastModified: string | null;
}

export interface OrphanScanResult {
	source?: 'r2' | 'local' | 'none';
	scope: string;
	totalCount: number;
	avatarCount: number;
	broadcastCount: number;
	otherCount?: number;
	totalBytes: number;
	truncated: boolean;
	minAgeHours: number;
	deleteAllowed?: boolean;
	sampleKeys: OrphanSampleKey[];
}

export function orphanScopeLabel(value: string): string {
	return value === 'user_uploads' ? 'только avatars/ и broadcasts/' : 'все папки бакета';
}

export function isOrphanScope(value: string): value is OrphanScope {
	return value === 'all' || value === 'user_uploads';
}

/** The scope of the last scan is stale after switching the select. */
export function isOrphanScanStale(
	scanResult: Pick<OrphanScanResult, 'scope'> | null,
	scope: OrphanScope
): boolean {
	return !scanResult || scanResult.scope !== scope;
}

export function orphanCleanupConfirmDescription(
	scanResult: Pick<OrphanScanResult, 'scope' | 'minAgeHours' | 'totalCount' | 'totalBytes'> | null,
	scope: OrphanScope
): string {
	return `Область: ${orphanScopeLabel(scanResult?.scope ?? scope)}. Будет удалено файлов старше ${scanResult?.minAgeHours ?? 24} ч: ${scanResult?.totalCount ?? 0} (${formatBytes(scanResult?.totalBytes ?? 0)}).`;
}

export function orphanCleanupSuccessMessage(deletedCount: number, freedBytes: number): string {
	return `Удалено: ${deletedCount} (${formatBytes(freedBytes)})`;
}
