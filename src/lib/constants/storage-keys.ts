/**
 * Centralized browser localStorage keys shared across client services and UI.
 * Keeping keys in one module avoids silent drift across theme, sync, audio, and PWA code.
 */
export const STORAGE_KEYS = {
	THEME: 'hedgehog:theme',
	SIDEBAR_COLLAPSED: 'hedgehog:sidebar_collapsed',
	AUDIO_UI_STORE: 'audio:ui:store',
	FORCE_OFFLINE: 'hedgehog:force-offline',
	AUTH_SESSION: 'hedgehog_auth_session',
	AUTH_ACCOUNTS: 'hedgehog_auth_accounts',
	USER_SYNC_ETAG: 'hedgehog:user-sync-etag',
	MIRROR_PREFERENCE: 'hedgehog:mirror'
} as const;
