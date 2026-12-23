import { liveQuery } from 'dexie';
import { createLogger } from '$lib/shared/lib/logger';

const log = createLogger('DB');

export function useDexie<T>(querier: () => Promise<T>, fallback: () => T, deps?: () => unknown) {
	let data = $state.raw<T>(fallback());
	let isLoading = $state(true);

	$effect(() => {
		// Evaluate dependencies synchronously so Svelte 5 tracks them
		if (deps) deps();

		isLoading = true;
		const observable = liveQuery(querier);
		const subscription = observable.subscribe({
			next: (val) => {
				data = val;
				isLoading = false;
			},
			error: (err) => {
				log.error('Ошибка подписки Dexie liveQuery:', err);
				isLoading = false;
			}
		});

		return () => subscription.unsubscribe();
	});

	return {
		get data() {
			return data;
		},
		get isLoading() {
			return isLoading;
		}
	};
}
