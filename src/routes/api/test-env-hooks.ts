import module from 'node:module';

let registered = false;
const envModuleUrl =
	'data:text/javascript,' + encodeURIComponent('export const env = process.env;');

/**
 * Direct route-handler tests run under tsx, outside Vite, so SvelteKit's virtual
 * $env modules are resolved to process.env. No application module is mocked.
 */
export function registerSvelteKitEnvHooks(): void {
	if (registered) return;
	registered = true;
	module.registerHooks({
		resolve(specifier, context, nextResolve) {
			if (specifier === '$env/dynamic/private' || specifier === '$env/dynamic/public') {
				return { url: envModuleUrl, shortCircuit: true };
			}
			return nextResolve(specifier, context);
		}
	});
}
