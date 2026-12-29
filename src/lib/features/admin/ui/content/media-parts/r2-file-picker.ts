import { adminStrings } from '$lib/shared/constants';
import type { MediaType } from '$lib/shared/types';

/** Explicit title wins; otherwise the title follows the locked media type. */
export function r2FilePickerTitle(type: MediaType | 'all', override?: string): string {
	if (override) return override;
	switch (type) {
		case 'all':
			return 'Выбрать файлы из R2';
		case 'image':
			return adminStrings.r2PickImageTitle;
		case 'audio':
			return adminStrings.r2PickAudioTitle;
		case 'video':
			return adminStrings.r2PickVideoTitle;
		default:
			return adminStrings.r2PickDocumentTitle;
	}
}
