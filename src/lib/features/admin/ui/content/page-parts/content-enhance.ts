import type { SubmitFunction } from '@sveltejs/kit';
import { adminToast } from '$lib/features/admin/ui/toast.svelte';
import { adminStrings } from '$lib/shared/constants';
import { preserveScroll } from '$lib/shared/lib/utils';

/**
 * Enhanced-submit callback for the admin content settings forms: keeps the typed
 * values after a successful save (no form reset, no page invalidation) and reports
 * errors via the shared admin toast.
 */
export function createSettingsEnhance(
	successMessage: string,
	onSuccess?: () => void
): SubmitFunction {
	return () =>
		async ({ result, update }) => {
			if (result.type === 'failure') {
				const failure = result.data as { error?: string } | undefined;
				adminToast.error(failure?.error ?? adminStrings.contentSettingsSaveError);
			} else if (result.type === 'error') {
				adminToast.error(adminStrings.contentSettingsServerError);
			} else {
				adminToast.success(successMessage);
				onSuccess?.();
			}
			// Settings live in local state after saving, so page data does not need
			// a full invalidation (it used to remount the block and close it).
			await preserveScroll(() => update({ reset: false, invalidateAll: false }));
		};
}
