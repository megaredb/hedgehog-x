import { onMount } from 'svelte';

/**
 * Iframes are separate documents, so they keep the theme they were loaded with.
 * Return a `src` builder that adds a cache-busting query whenever the board's
 * `<html class="dark">` toggles, so the snapshots re-render in the board theme.
 */
export function createFrameThemeSrc(): (path: string) => string {
	let token = $state('');

	onMount(() => {
		let dark = document.documentElement.classList.contains('dark');
		const observer = new MutationObserver(() => {
			const next = document.documentElement.classList.contains('dark');
			if (next === dark) return;
			dark = next;
			token = `ub-theme=${next ? 'dark' : 'light'}-${Date.now()}`;
		});
		observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
		return () => observer.disconnect();
	});

	return (path: string) => {
		if (!token) return path;
		return `${path}${path.includes('?') ? '&' : '?'}${token}`;
	};
}
