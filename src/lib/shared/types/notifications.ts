/**
 * User-facing notification DTOs shared by the notifications server module and
 * the UI (settings switches, /notifications). Pure types only.
 */
export interface UserNotification {
	id: string;
	kind: string;
	chapterId: string | null;
	chapterTitle: string | null;
	chapterNumber: number | null;
	volumeId: string | null;
	volumeTitle: string | null;
	bookId: string | null;
	bookTitle: string | null;
	title: string | null;
	body: string | null;
	href: string | null;
	imageUrl: string | null;
	coverUrl: string | null;
	coverBlurhash: string | null;
	createdAt: string;
	readAt: string | null;
}

export interface NotificationPreferences {
	chapterNotifications: boolean;
	paymentNotifications: boolean;
	subscriptionExpiryNotifications: boolean;
	systemNotifications: boolean;
	leaderboardNotifications: boolean;
	proposalNotifications: boolean;
	broadcastOfficialNotifications: boolean;
	broadcastCommunityNotifications: boolean;
	telegramNotifications: boolean;
	telegramQuiet: boolean;
}
