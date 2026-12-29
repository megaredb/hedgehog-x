import type { WheelPickerOption } from '@uinstinct/svelte-wheel-picker';
import { strings } from '$lib/shared/constants';

export type SleepDuration = number | 'end_of_track';

export const SLEEP_TIMER_PRESETS: WheelPickerOption<SleepDuration>[] = [
	{ value: 5, label: strings.player.sleep5Min },
	{ value: 10, label: strings.player.sleep10Min },
	{ value: 15, label: strings.player.sleep15Min },
	{ value: 20, label: strings.player.sleep20Min },
	{ value: 25, label: strings.player.sleep25Min },
	{ value: 30, label: strings.player.sleep30Min },
	{ value: 45, label: strings.player.sleep45Min },
	{ value: 60, label: strings.player.sleep60Min },
	{ value: 90, label: strings.player.sleep90Min },
	{ value: 120, label: strings.player.sleep120Min },
	{ value: 'end_of_track', label: strings.player.sleepEndOfChapter }
];

export const SLEEP_TIMER_QUICK_PRESETS: SleepDuration[] = [15, 30, 60, 'end_of_track'];

export function formatSleepRemaining(totalSec: number): string {
	const h = Math.floor(totalSec / 3600);
	const m = Math.floor((totalSec % 3600) / 60);
	const s = totalSec % 60;
	const pad = (n: number) => n.toString().padStart(2, '0');
	if (h > 0) return `${h}:${pad(m)}:${pad(s)}`;
	return `${pad(m)}:${pad(s)}`;
}

export function sleepDurationShortLabel(duration: SleepDuration): string {
	return duration === 'end_of_track'
		? strings.player.sleepEndOfChapter
		: strings.player.sleepMinShort(duration);
}

export interface SleepTimerSnapshot {
	endsAt: number | null;
	endOnTrack: boolean;
	remainingSec: number;
}

export function isSleepTimerActive(snapshot: SleepTimerSnapshot): boolean {
	return snapshot.endsAt !== null || snapshot.endOnTrack;
}

export function sleepTimerActiveLabel(snapshot: SleepTimerSnapshot): string | null {
	if (snapshot.endOnTrack) return strings.player.sleepUntilEndOfChapter;
	if (snapshot.endsAt) return formatSleepRemaining(snapshot.remainingSec);
	return null;
}

export function sleepTimerTooltip(snapshot: SleepTimerSnapshot): string {
	const active = isSleepTimerActive(snapshot);
	return active
		? strings.player.sleepTimerTooltip(sleepTimerActiveLabel(snapshot) ?? '')
		: strings.player.sleepTimer;
}

export function sleepTimerSubmitLabel(active: boolean): string {
	return active ? strings.player.sleepUpdateBtn : strings.player.sleepStartBtn;
}
