// Vite's `import.meta.glob` excludes the importing module from its own results.
// Keep the glob in a .ts helper so every .svelte file — Inventory.svelte included —
// is present in the index.
const libModules = import.meta.glob('/src/lib/**/*.svelte');
const routeModules = import.meta.glob('/src/routes/**/+page*.svelte');
const routeSvelteModules = import.meta.glob('/src/routes/**/*.svelte');

function stripSlash(key: string): string {
	return key.startsWith('/') ? key.slice(1) : key;
}

// All src/lib .svelte paths, relative to the repo root.
export const libSveltePaths: string[] = Object.keys(libModules).map(stripSlash).sort();

// All src/routes +page*.svelte paths, relative to the repo root.
export const routePagePaths: string[] = Object.keys(routeModules).map(stripSlash).sort();

// All route .svelte files (pages, layouts, +error). Used for refactor progress accounting.
export const routeSveltePaths: string[] = Object.keys(routeSvelteModules).map(stripSlash).sort();
