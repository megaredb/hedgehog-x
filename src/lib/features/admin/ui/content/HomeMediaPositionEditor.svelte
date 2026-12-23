<script lang="ts">
	import { untrack } from 'svelte';
	import { Button } from '$lib/shared/ui/button';
	import { notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import { adminStrings } from '$lib/shared/constants';

	interface Props {
		imageUrl: string | null;
		videoUrl: string | null;
		imagePortraitX?: number;
		imagePortraitY?: number;
		imageLandscapeX?: number;
		imageLandscapeY?: number;
		videoPortraitX?: number;
		videoPortraitY?: number;
		videoLandscapeX?: number;
		videoLandscapeY?: number;
	}

	let {
		imageUrl,
		videoUrl,
		imagePortraitX = 50,
		imagePortraitY = 50,
		imageLandscapeX = 50,
		imageLandscapeY = 50,
		videoPortraitX = 50,
		videoPortraitY = 50,
		videoLandscapeX = 50,
		videoLandscapeY = 50
	}: Props = $props();

	let rootEl = $state<HTMLElement | null>(null);
	let orientation = $state<'portrait' | 'landscape'>('portrait');
	let imagePX = $state(untrack(() => imagePortraitX));
	let imagePY = $state(untrack(() => imagePortraitY));
	let imageLX = $state(untrack(() => imageLandscapeX));
	let imageLY = $state(untrack(() => imageLandscapeY));
	let videoPX = $state(untrack(() => videoPortraitX));
	let videoPY = $state(untrack(() => videoPortraitY));
	let videoLX = $state(untrack(() => videoLandscapeX));
	let videoLY = $state(untrack(() => videoLandscapeY));

	function clamp(value: number): number {
		return Math.max(0, Math.min(100, Math.round(value)));
	}

	function valuesFor(media: 'image' | 'video'): { x: number; y: number } {
		if (media === 'image') {
			return orientation === 'portrait' ? { x: imagePX, y: imagePY } : { x: imageLX, y: imageLY };
		}
		return orientation === 'portrait' ? { x: videoPX, y: videoPY } : { x: videoLX, y: videoLY };
	}

	function setValues(media: 'image' | 'video', x: number, y: number): void {
		if (media === 'image') {
			if (orientation === 'portrait') {
				imagePX = clamp(x);
				imagePY = clamp(y);
			} else {
				imageLX = clamp(x);
				imageLY = clamp(y);
			}
			return;
		}
		if (orientation === 'portrait') {
			videoPX = clamp(x);
			videoPY = clamp(y);
		} else {
			videoLX = clamp(x);
			videoLY = clamp(y);
		}
	}

	function mediaPosition(media: 'image' | 'video'): string {
		const { x, y } = valuesFor(media);
		return `${x}% ${y}%`;
	}

	function beginDrag(media: 'image' | 'video', event: PointerEvent): void {
		const frame = event.currentTarget as HTMLElement;
		const mediaElement = frame.querySelector<HTMLImageElement | HTMLVideoElement>('img, video');
		if (!mediaElement) return;
		const rect = frame.getBoundingClientRect();
		const naturalWidth =
			mediaElement instanceof HTMLVideoElement
				? mediaElement.videoWidth
				: mediaElement.naturalWidth;
		const naturalHeight =
			mediaElement instanceof HTMLVideoElement
				? mediaElement.videoHeight
				: mediaElement.naturalHeight;
		if (!naturalWidth || !naturalHeight || !rect.width || !rect.height) return;
		const scale = Math.max(rect.width / naturalWidth, rect.height / naturalHeight);
		const overflowX = Math.max(0, naturalWidth * scale - rect.width);
		const overflowY = Math.max(0, naturalHeight * scale - rect.height);
		const start = valuesFor(media);
		const startX = event.clientX;
		const startY = event.clientY;
		const onMove = (moveEvent: PointerEvent) => {
			const x =
				overflowX > 0 ? start.x - ((moveEvent.clientX - startX) / overflowX) * 100 : start.x;
			const y =
				overflowY > 0 ? start.y - ((moveEvent.clientY - startY) / overflowY) * 100 : start.y;
			setValues(media, x, y);
		};
		const onEnd = () => {
			frame.removeEventListener('pointermove', onMove);
			frame.removeEventListener('pointerup', onEnd);
			frame.removeEventListener('pointercancel', onEnd);
			try {
				frame.releasePointerCapture(event.pointerId);
			} catch {
				/* noop */
			}
			notifyAutosave(frame);
		};
		frame.setPointerCapture(event.pointerId);
		frame.addEventListener('pointermove', onMove);
		frame.addEventListener('pointerup', onEnd);
		frame.addEventListener('pointercancel', onEnd);
		event.preventDefault();
	}

	function fitVideoToImage(): void {
		videoPX = imagePX;
		videoPY = imagePY;
		videoLX = imageLX;
		videoLY = imageLY;
		notifyAutosave(rootEl);
	}

	function resetToCenter(): void {
		imagePX = 50;
		imagePY = 50;
		imageLX = 50;
		imageLY = 50;
		videoPX = 50;
		videoPY = 50;
		videoLX = 50;
		videoLY = 50;
		notifyAutosave(rootEl);
	}
</script>

<div bind:this={rootEl} class="space-y-3 rounded-xl border border-border/50 bg-background/40 p-3">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div>
			<p class="text-xs font-medium">{adminStrings.homeMediaMobileFrameTitle}</p>
			<p class="text-[11px] text-muted-foreground">
				{adminStrings.homeMediaMobileFrameHint}
			</p>
		</div>
		<div class="flex gap-1 rounded-md border border-border/50 bg-muted/40 p-0.5">
			<button
				type="button"
				class="rounded px-2 py-1 text-[11px] {orientation === 'portrait'
					? 'bg-background text-foreground shadow-sm'
					: 'text-muted-foreground'}"
				onclick={() => (orientation = 'portrait')}>{adminStrings.homeMediaPortrait}</button
			>
			<button
				type="button"
				class="rounded px-2 py-1 text-[11px] {orientation === 'landscape'
					? 'bg-background text-foreground shadow-sm'
					: 'text-muted-foreground'}"
				onclick={() => (orientation = 'landscape')}>{adminStrings.homeMediaLandscape}</button
			>
		</div>
	</div>

	<div class="grid grid-cols-2 gap-3">
		<div class="space-y-1">
			<p class="text-[11px] font-medium">{adminStrings.homeMediaImageLabel}</p>
			<div
				role="group"
				aria-label={adminStrings.homeMediaImageDragAria}
				class="relative mx-auto w-full touch-none overflow-hidden rounded-lg border border-border/60 bg-muted {orientation ===
				'portrait'
					? 'aspect-[9/16] max-w-[150px]'
					: 'aspect-video'}"
				onpointerdown={(event) => beginDrag('image', event)}
			>
				{#if imageUrl}
					<img
						src={imageUrl}
						alt=""
						class="pointer-events-none absolute inset-0 h-full w-full object-cover select-none"
						style="object-position: {mediaPosition('image')}"
						draggable="false"
					/>
				{:else}
					<div
						class="flex h-full items-center justify-center px-2 text-center text-[10px] text-muted-foreground"
					>
						{adminStrings.homeMediaUploadImageFirst}
					</div>
				{/if}
			</div>
			<p class="text-center text-[10px] text-muted-foreground">
				X {valuesFor('image').x}% · Y {valuesFor('image').y}%
			</p>
		</div>
		<div class="space-y-1">
			<p class="text-[11px] font-medium">{adminStrings.homeMediaVideoLabel}</p>
			<div
				role="group"
				aria-label={adminStrings.homeMediaVideoDragAria}
				class="relative mx-auto w-full touch-none overflow-hidden rounded-lg border border-border/60 bg-muted {orientation ===
				'portrait'
					? 'aspect-[9/16] max-w-[150px]'
					: 'aspect-video'}"
				onpointerdown={(event) => beginDrag('video', event)}
			>
				{#if videoUrl}
					<video
						src={videoUrl}
						class="pointer-events-none absolute inset-0 h-full w-full object-cover select-none"
						style="object-position: {mediaPosition('video')}"
						autoplay
						muted
						loop
						playsinline
						preload="metadata"
					></video>
				{:else}
					<div
						class="flex h-full items-center justify-center px-2 text-center text-[10px] text-muted-foreground"
					>
						{adminStrings.homeMediaUploadVideoFirst}
					</div>
				{/if}
			</div>
			<p class="text-center text-[10px] text-muted-foreground">
				X {valuesFor('video').x}% · Y {valuesFor('video').y}%
			</p>
		</div>
	</div>

	<div class="flex flex-wrap items-center gap-2">
		<Button type="button" size="sm" variant="outline" onclick={fitVideoToImage}
			>{adminStrings.homeMediaFitVideoBtn}</Button
		>
		<Button type="button" size="sm" variant="ghost" onclick={resetToCenter}
			>{adminStrings.homeMediaResetCenterBtn}</Button
		>
	</div>

	<input type="hidden" name="homeImagePortraitX" value={imagePX} />
	<input type="hidden" name="homeImagePortraitY" value={imagePY} />
	<input type="hidden" name="homeImageLandscapeX" value={imageLX} />
	<input type="hidden" name="homeImageLandscapeY" value={imageLY} />
	<input type="hidden" name="homeVideoPortraitX" value={videoPX} />
	<input type="hidden" name="homeVideoPortraitY" value={videoPY} />
	<input type="hidden" name="homeVideoLandscapeX" value={videoLX} />
	<input type="hidden" name="homeVideoLandscapeY" value={videoLY} />
</div>
