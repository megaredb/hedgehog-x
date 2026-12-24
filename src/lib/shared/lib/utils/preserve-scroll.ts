/**
 * Runs an async update (typically SvelteKit's `update()` after a form action)
 * and restores the window scroll position, including the repaint that follows
 * the DOM patch. Admin pages are long, and invalidating page data while a modal
 * is open used to throw the reader back to the top of the page.
 */
export async function preserveScroll<T>(task: () => Promise<T>): Promise<T> {
	if (typeof window === 'undefined') return task();
	const x = window.scrollX;
	const y = window.scrollY;
	try {
		return await task();
	} finally {
		window.scrollTo(x, y);
		requestAnimationFrame(() => {
			if (window.scrollY !== y || window.scrollX !== x) window.scrollTo(x, y);
		});
	}
}
