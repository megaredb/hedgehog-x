/**
 * Reusable clipboard copy controller with auto-resetting visual feedback.
 * Replaces repeated `navigator.clipboard.writeText` + `setTimeout` boilerplate across UI.
 */
export class CopyFeedback {
	copiedKey = $state<string | null>(null);
	private timer: ReturnType<typeof setTimeout> | null = null;

	async copy(text: string, key = 'default', resetMs = 2000): Promise<boolean> {
		if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
			return false;
		}
		try {
			await navigator.clipboard.writeText(text);
			this.copiedKey = key;
			if (this.timer) clearTimeout(this.timer);
			this.timer = setTimeout(() => {
				if (this.copiedKey === key) this.copiedKey = null;
				this.timer = null;
			}, resetMs);
			return true;
		} catch {
			return false;
		}
	}

	isCopied(key = 'default'): boolean {
		return this.copiedKey === key;
	}

	destroy(): void {
		if (this.timer) {
			clearTimeout(this.timer);
			this.timer = null;
		}
	}
}
