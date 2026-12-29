/** Pure view model of the autosave status pill. */
import type { AutosaveStatus } from '$lib/shared/lib/actions/autosave';
import type { StatusBadgeVariant } from '$lib/shared/ui/status-badge';

export type AutosaveStatusIcon = 'spinner' | 'check' | 'alert';

export interface AutosaveStatusView {
	variant: StatusBadgeVariant;
	label: string;
	icon: AutosaveStatusIcon | null;
}

/** The idle status (and anything unknown) renders nothing. */
export function autosaveStatusView(status: AutosaveStatus): AutosaveStatusView | null {
	switch (status) {
		case 'saving':
			return { variant: 'progress', label: 'Сохранение…', icon: 'spinner' };
		case 'saved':
			return { variant: 'ok', label: 'Сохранено', icon: 'check' };
		case 'dirty':
			return { variant: 'warning', label: 'Есть изменения…', icon: null };
		case 'invalid':
			return { variant: 'warning', label: 'Проверьте поля', icon: 'alert' };
		case 'error':
			return { variant: 'error', label: 'Ошибка сохранения', icon: 'alert' };
		default:
			return null;
	}
}
