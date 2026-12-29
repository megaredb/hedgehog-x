const SHOW_CHAPTER_TIME_TITLE = 'Показать время главы';
const SHOW_PROGRAM_TIME_TITLE = 'Показать общее время эфира';

/** H:MM:SS with a clamped, floored, finite input. */
export function formatPlayerTime(seconds: number): string {
	const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
	const hours = Math.floor(safe / 3600);
	const minutes = Math.floor((safe % 3600) / 60);
	return `${hours}:${String(minutes).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

export interface TimeDisplayInput {
	currentTime: number;
	duration: number;
	isLive: boolean;
	remaining?: boolean;
	programTime?: number | null;
	programDuration?: number | null;
	/** Broadcast program bar is active and the user chose chapter-local time. */
	showChapterTime?: boolean;
	hasToggle?: boolean;
}

export interface TimeDisplayModel {
	value: string;
	showLiveIcon: boolean;
	hasProgramTime: boolean;
	showingProgramTime: boolean;
	toggleable: boolean;
	toggleTitle: string;
	toggleAriaLabel: string | undefined;
}

/** Pure model behind AudioPlayerTimeDisplay: value, live state and toggle labels. */
export function buildTimeDisplayModel(input: TimeDisplayInput): TimeDisplayModel {
	const {
		currentTime,
		duration,
		isLive,
		remaining = false,
		programTime = null,
		programDuration = null,
		showChapterTime = false,
		hasToggle = false
	} = input;

	const hasProgramTime =
		typeof programTime === 'number' &&
		Number.isFinite(programTime) &&
		typeof programDuration === 'number' &&
		Number.isFinite(programDuration);
	const showingProgramTime = hasProgramTime && !showChapterTime;
	const effectiveCurrentTime = showingProgramTime ? (programTime as number) : currentTime;
	const effectiveDuration = showingProgramTime ? (programDuration as number) : duration;
	const formattedCurrentTime = formatPlayerTime(effectiveCurrentTime);
	const formattedRemaining = formatPlayerTime(
		Math.max(0, effectiveDuration - effectiveCurrentTime)
	);

	let value: string;
	if (isLive && !hasProgramTime && remaining) value = 'LIVE';
	else if (isLive && !hasProgramTime && !remaining) value = formattedCurrentTime;
	else value = remaining ? formattedRemaining : formattedCurrentTime;

	const showLiveIcon = isLive && !hasProgramTime && remaining;
	const toggleable = hasProgramTime && hasToggle;
	const toggleTitle = showChapterTime ? SHOW_PROGRAM_TIME_TITLE : SHOW_CHAPTER_TIME_TITLE;

	let toggleAriaLabel: string | undefined;
	if (hasProgramTime) {
		const total = formatPlayerTime(effectiveDuration);
		const label = showChapterTime
			? remaining
				? `Осталось в главе ${formattedRemaining}`
				: `Время главы ${formattedCurrentTime} из ${total}`
			: remaining
				? `Осталось в эфире ${formattedRemaining}`
				: `Время эфира ${formattedCurrentTime} из ${total}`;
		toggleAriaLabel = `${label}. ${toggleTitle}`;
	}

	return {
		value,
		showLiveIcon,
		hasProgramTime,
		showingProgramTime,
		toggleable,
		toggleTitle,
		toggleAriaLabel
	};
}
