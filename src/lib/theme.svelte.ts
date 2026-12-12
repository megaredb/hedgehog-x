import { browser } from '$app/environment';
import { readUiCookie, UI_THEME_COOKIE, writeUiCookie } from '$lib/client/ui-cookies';

export type ThemeMode = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'hedgehog:theme';

function parseMode(value: string | null): ThemeMode | null {
	return value === 'light' || value === 'dark' || value === 'system' ? value : null;
}

function readMode(): ThemeMode {
	if (!browser) return 'dark';
	const fromCookie = parseMode(readUiCookie(UI_THEME_COOKIE));
	if (fromCookie) return fromCookie;
	try {
		return parseMode(localStorage.getItem(STORAGE_KEY)) ?? 'dark';
	} catch {
		return 'dark';
	}
}

function prefersDark(): boolean {
	return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function apply(mode: ThemeMode): void {
	if (!browser) return;
	const dark = mode === 'dark' || (mode === 'system' && prefersDark());
	document.documentElement.classList.toggle('dark', dark);
	document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
}

export const themeState = $state({ mode: readMode() });

export function setTheme(mode: ThemeMode, options: { sync?: boolean } = {}): void {
	themeState.mode = mode;
	try {
		localStorage.setItem(STORAGE_KEY, mode);
	} catch {
		// Private mode or disabled storage.
	}
	if (browser) {
		writeUiCookie(UI_THEME_COOKIE, mode);
		if (options.sync !== false) {
			void import('$lib/client/services/preferencesSync').then((mod) =>
				mod.enqueuePreferencesUpdate({ theme: mode })
			);
		}
	}
	apply(mode);
}

export function toggleTheme(): void {
	setTheme(themeState.mode === 'dark' ? 'light' : 'dark');
}

if (browser) apply(themeState.mode);
