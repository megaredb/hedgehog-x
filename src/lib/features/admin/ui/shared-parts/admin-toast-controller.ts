/** Timer logic of the admin toast store, independent from Svelte runes. */

export type AdminToastKind = 'success' | 'error';

export interface AdminToastMessage {
	kind: AdminToastKind;
	text: string;
}

export interface AdminToastController {
	show: (kind: AdminToastKind, text: string, timeout?: number) => void;
	success: (text: string) => void;
	error: (text: string) => void;
	dismiss: () => void;
}

/**
 * Success toasts self-dismiss after the timeout; errors stay until dismissed
 * or replaced. The sink receives every next value (including null).
 */
export function createAdminToastController(
	sink: (message: AdminToastMessage | null) => void
): AdminToastController {
	let timer: ReturnType<typeof setTimeout> | undefined;
	let version = 0;

	function show(kind: AdminToastKind, text: string, timeout = 5000): void {
		const current = ++version;
		sink({ kind, text });
		clearTimeout(timer);
		timer = undefined;
		if (kind === 'success') {
			timer = setTimeout(() => {
				if (version === current) sink(null);
			}, timeout);
		}
	}

	function dismiss(): void {
		version += 1;
		clearTimeout(timer);
		timer = undefined;
		sink(null);
	}

	return {
		show,
		success: (text: string) => show('success', text),
		error: (text: string) => show('error', text),
		dismiss
	};
}
