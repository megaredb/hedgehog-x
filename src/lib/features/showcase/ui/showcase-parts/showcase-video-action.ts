/**
 * Play/pause a showcase background video. Every slide is driven by the
 * global video-background preference so switching slides never restarts it.
 *
 * `bind:this` on an array index is not reactive enough to replay after a
 * reload/remount, so the action owns playback.
 */
export function autoplayVideo(node: HTMLVideoElement, enabled: boolean) {
	let active = enabled;
	const play = () => {
		if (!active) return;
		node.muted = true;
		// With preload="none" some browsers reject play() before the source
		// is selected, so kick off loading and retry from the ready events.
		if (node.networkState === 0) {
			node.preload = 'metadata';
			node.load();
		}
		void node.play().catch(() => {
			// A later loadedmetadata/canplay event retries.
		});
	};
	const onReady = () => play();
	node.addEventListener('loadedmetadata', onReady);
	node.addEventListener('loadeddata', onReady);
	node.addEventListener('canplay', onReady);
	play();
	return {
		update(next: boolean) {
			active = next;
			if (active) play();
			else node.pause();
		},
		destroy() {
			node.removeEventListener('loadedmetadata', onReady);
			node.removeEventListener('loadeddata', onReady);
			node.removeEventListener('canplay', onReady);
		}
	};
}
