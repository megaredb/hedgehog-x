import {
	createAdminToastController,
	type AdminToastKind,
	type AdminToastMessage
} from '$lib/features/admin/ui/shared-parts';

export type { AdminToastKind, AdminToastMessage } from '$lib/features/admin/ui/shared-parts';

class AdminToastStore {
	current = $state<AdminToastMessage | null>(null);

	#controller = createAdminToastController((message) => {
		this.current = message;
	});

	show(kind: AdminToastKind, text: string, timeout = 5000): void {
		this.#controller.show(kind, text, timeout);
	}

	success(text: string): void {
		this.#controller.success(text);
	}

	error(text: string): void {
		this.#controller.error(text);
	}

	dismiss(): void {
		this.#controller.dismiss();
	}
}

export const adminToast = new AdminToastStore();
