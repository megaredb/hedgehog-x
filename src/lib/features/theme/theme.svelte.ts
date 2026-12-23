import { browser } from '$app/environment';
import { readUiCookie, UI_THEME_COOKIE, writeUiCookie } from '$lib/features/client/ui-cookies';
import { publishPreferencesPatch } from '$lib/shared/lib/preferencesBridge';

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

function resolveThemeMode(mode: ThemeMode, systemDark = prefersDark()): 'light' | 'dark' {
	return mode === 'dark' || (mode === 'system' && systemDark) ? 'dark' : 'light';
}

function apply(mode: ThemeMode): void {
	if (!browser) return;
	const resolved = resolveThemeMode(mode);
	const dark = resolved === 'dark';
	themeState.resolved = resolved;
	document.documentElement.classList.toggle('dark', dark);
	document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
}

const initialMode = readMode();

export const themeState = $state<{ mode: ThemeMode; resolved: 'light' | 'dark' }>({
	mode: initialMode,
	resolved: resolveThemeMode(initialMode)
});

export function setTheme(mode: ThemeMode, options: { sync?: boolean } = {}): void {
	if (!browser) return;
	themeState.mode = mode;
	try {
		localStorage.setItem(STORAGE_KEY, mode);
	} catch {
		// Private mode or disabled storage.
	}
	writeUiCookie(UI_THEME_COOKIE, mode);
	if (options.sync !== false) {
		publishPreferencesPatch({ theme: mode });
	}
	apply(mode);
}

export function toggleTheme(): void {
	setTheme(themeState.resolved === 'dark' ? 'light' : 'dark');
}

if (browser) {
	apply(themeState.mode);
	const darkScheme = window.matchMedia('(prefers-color-scheme: dark)');
	const onSystemChange = () => {
		if (themeState.mode === 'system') apply('system');
	};
	darkScheme.addEventListener('change', onSystemChange);
}
