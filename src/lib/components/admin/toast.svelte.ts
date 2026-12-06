export type AdminToastKind = 'success' | 'error';

export interface AdminToastMessage {
	kind: AdminToastKind;
	text: string;
}

class AdminToastStore {
	current = $state<AdminToastMessage | null>(null);
	#timer: ReturnType<typeof setTimeout> | undefined;
	#version = 0;

	show(kind: AdminToastKind, text: string, timeout = 5000): void {
		const version = ++this.#version;
		this.current = { kind, text };
		clearTimeout(this.#timer);
		if (kind === 'success') {
			this.#timer = setTimeout(() => {
				if (this.#version === version) this.current = null;
			}, timeout);
		}
	}

	success(text: string): void {
		this.show('success', text);
	}

	error(text: string): void {
		this.show('error', text);
	}

	dismiss(): void {
		this.#version += 1;
		clearTimeout(this.#timer);
		this.current = null;
	}
}

export const adminToast = new AdminToastStore();
