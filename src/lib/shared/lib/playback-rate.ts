const playbackRateFormatter = new Intl.NumberFormat('ru-RU', {
	maximumFractionDigits: 2,
	minimumFractionDigits: 0
});

/** Playback rate label in the Russian locale: 0,25×, 1,25×. */
export function formatPlaybackRate(rate: number): string {
	return `${playbackRateFormatter.format(rate)}×`;
}
