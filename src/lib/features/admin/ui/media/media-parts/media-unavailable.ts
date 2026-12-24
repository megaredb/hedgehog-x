/** Client-safe shape of an error-log entry shown in the media page card. */
export interface MediaUnavailableEntryData {
	id: string;
	message: string;
	stack: string | null;
	route: string | null;
	url: string | null;
	method: string | null;
	status: number | null;
	occurrences: number;
	firstSeenAt: Date | string;
	lastSeenAt: Date | string;
	userId: string | null;
	userName: string | null;
	userCustomName: string | null;
}
