import { browser } from '$app/environment';

export type ThemeMode = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'hedgehog:theme';

function readMode(): ThemeMode {
	if (!browser) return 'dark';
	try {
		const value = localStorage.getItem(STORAGE_KEY);
		return value === 'light' || value === 'dark' || value === 'system' ? value : 'dark';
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

export function setTheme(mode: ThemeMode): void {
	themeState.mode = mode;
	try {
		localStorage.setItem(STORAGE_KEY, mode);
	} catch {
		// Private mode or disabled storage.
	}
	apply(mode);
}

export function toggleTheme(): void {
	setTheme(themeState.mode === 'dark' ? 'light' : 'dark');
}

if (browser) apply(themeState.mode);
