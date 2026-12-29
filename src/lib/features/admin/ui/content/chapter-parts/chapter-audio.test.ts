import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { probeAudioDuration, roundAudioDuration, type AudioProbeTarget } from './chapter-audio';

class FakeAudio implements AudioProbeTarget {
	preload = '';
	src = '';
	duration = Number.NaN;
	private listeners = new Map<string, Set<() => void>>();

	addEventListener(type: string, listener: () => void) {
		let set = this.listeners.get(type);
		if (!set) {
			set = new Set();
			this.listeners.set(type, set);
		}
		set.add(listener);
	}

	removeEventListener(type: string, listener: () => void) {
		this.listeners.get(type)?.delete(listener);
	}

	emit(type: string) {
		for (const listener of [...(this.listeners.get(type) ?? [])]) listener();
	}

	listenerCount(type: string) {
		return this.listeners.get(type)?.size ?? 0;
	}
}

function setup(candidates: string[]) {
	const audios: FakeAudio[] = [];
	const resolved: number[] = [];
	let settled = 0;
	const env = {
		candidates: () => candidates,
		createAudio: () => {
			const audio = new FakeAudio();
			audios.push(audio);
			return audio;
		}
	};
	return {
		audios,
		resolved,
		get settled() {
			return settled;
		},
		run(url = 'https://media.example/a.mp3') {
			probeAudioDuration(
				url,
				(seconds) => resolved.push(seconds),
				() => {
					settled += 1;
				},
				env
			);
		}
	};
}

describe('roundAudioDuration', () => {
	it('rounds a finite positive duration to milliseconds', () => {
		assert.equal(roundAudioDuration(61.23456), 61.235);
		assert.equal(roundAudioDuration(12.0004), 12);
		assert.equal(roundAudioDuration(0), null);
		assert.equal(roundAudioDuration(-5), null);
		assert.equal(roundAudioDuration(Number.NaN), null);
		assert.equal(roundAudioDuration(Number.POSITIVE_INFINITY), null);
	});
});

describe('probeAudioDuration', () => {
	it('resolves the duration from the first candidate and cleans up', () => {
		const state = setup(['https://cdn1/a.mp3', 'https://cdn2/a.mp3']);
		state.run();
		assert.equal(state.audios.length, 1);
		const audio = state.audios[0];
		assert.equal(audio.preload, 'metadata');
		assert.equal(audio.src, 'https://cdn1/a.mp3');
		audio.duration = 123.4567;
		audio.emit('loadedmetadata');
		assert.deepEqual(state.resolved, [123.457]);
		assert.equal(state.settled, 1);
		assert.equal(audio.src, '');
		assert.equal(audio.listenerCount('loadedmetadata'), 0);
		assert.equal(audio.listenerCount('error'), 0);
	});

	it('tries the next candidate when metadata has no usable duration', () => {
		const state = setup(['https://cdn1/a.mp3', 'https://cdn2/a.mp3']);
		state.run();
		state.audios[0].duration = Number.NaN;
		state.audios[0].emit('loadedmetadata');
		assert.equal(state.audios.length, 2);
		assert.equal(state.audios[1].src, 'https://cdn2/a.mp3');
		state.audios[1].duration = 42;
		state.audios[1].emit('loadedmetadata');
		assert.deepEqual(state.resolved, [42]);
		assert.equal(state.settled, 1);
	});

	it('tries the next candidate after a load error', () => {
		const state = setup(['https://cdn1/a.mp3', 'https://cdn2/a.mp3']);
		state.run();
		state.audios[0].emit('error');
		assert.equal(state.audios.length, 2);
		state.audios[1].duration = 30;
		state.audios[1].emit('loadedmetadata');
		assert.deepEqual(state.resolved, [30]);
		assert.equal(state.settled, 1);
	});

	it('settles once when all candidates fail', () => {
		const state = setup(['https://cdn1/a.mp3', 'https://cdn2/a.mp3']);
		state.run();
		state.audios[0].emit('error');
		state.audios[1].emit('error');
		assert.deepEqual(state.resolved, []);
		assert.equal(state.settled, 1);
	});

	it('settles immediately without creating audio when there are no candidates', () => {
		const state = setup([]);
		state.run();
		assert.equal(state.audios.length, 0);
		assert.equal(state.settled, 1);
		assert.deepEqual(state.resolved, []);
	});
});
