export interface UserAvatarSource {
	customAvatar?: string | null;
	image?: string | null;
	telegramAvatar?: string | null;
	discordAvatar?: string | null;
}

/** Single source of truth for the user's displayed avatar. */
export function resolveUserAvatarSrc(user: UserAvatarSource | null | undefined): string | null {
	if (!user) return null;
	const src =
		user.customAvatar?.trim() ||
		user.image?.trim() ||
		user.telegramAvatar?.trim() ||
		user.discordAvatar?.trim() ||
		'';
	return src || null;
}

/** Unicode-safe single-letter fallback for an avatar without an image. */
export function userAvatarInitial(name: string | null | undefined): string {
	const first = Array.from(name?.trim() ?? '')[0];
	return first ? first.toLocaleUpperCase('ru-RU') : '?';
}
