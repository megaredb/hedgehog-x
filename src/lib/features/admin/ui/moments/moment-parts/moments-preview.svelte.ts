import { SvelteMap } from 'svelte/reactivity';
import {
	clampMomentEditedSeconds,
	momentPreviewCaptureSeconds,
	momentPreviewStart
} from './moments';

/**
 * Local audio preview state shared by the moment submission cards: which
 * submission is playing, its registered audio element and the unsaved timecode edits.
 */
export class MomentPreviewState {
	activeAudioId = $state<string | null>(null);
	audioElements = new SvelteMap<string, HTMLAudioElement>();
	editedSeconds = new SvelteMap<string, number>();

	getEditedSeconds(sub: { id: string; timestampSeconds: number }): number {
		return this.editedSeconds.get(sub.id) ?? Math.round(sub.timestampSeconds);
	}

	setEditedSeconds(subId: string, seconds: number): void {
		this.editedSeconds.set(subId, clampMomentEditedSeconds(seconds));
	}

	capturePreviewTime(subId: string): void {
		const el = this.audioElements.get(subId);
		if (!el) return;
		const seconds = momentPreviewCaptureSeconds(el.currentTime);
		if (seconds === null) return;
		this.editedSeconds.set(subId, seconds);
	}

	registerAudio(node: HTMLAudioElement, key: string): { destroy(): void } {
		this.audioElements.set(key, node);
		return {
			destroy: () => {
				this.audioElements.delete(key);
			}
		};
	}

	playPreviewAround(subId: string, timestampSeconds: number): void {
		const el = this.audioElements.get(subId);
		if (!el) return;
		for (const [key, other] of this.audioElements.entries()) {
			if (key !== subId && !other.paused) other.pause();
		}
		el.currentTime = momentPreviewStart(timestampSeconds);
		this.activeAudioId = subId;
		void el.play().catch(() => {});
	}
}
