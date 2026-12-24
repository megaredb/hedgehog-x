<script lang="ts">
	import { untrack } from 'svelte';
	import { Button } from '$lib/shared/ui/button';
	import { notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import { adminStrings } from '$lib/shared/constants';
	import {
		HomeMediaPositionPreview,
		applyHomeMediaDrag,
		createHomeMediaPositions,
		fitVideoToHomeMediaPositions,
		getHomeMediaPosition,
		homeMediaFieldName,
		measureHomeMediaDragOverflow,
		resetHomeMediaPositions,
		type HomeMediaKind,
		type HomeMediaOrientation,
		type HomeMediaPositions
	} from '$lib/features/admin/ui/content/home-media-parts';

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

	const mediaKinds: HomeMediaKind[] = ['image', 'video'];
	const orientations: HomeMediaOrientation[] = ['portrait', 'landscape'];

	let rootEl = $state<HTMLElement | null>(null);
	let orientation = $state<HomeMediaOrientation>('portrait');
	let positions = $state<HomeMediaPositions>(
		untrack(() =>
			createHomeMediaPositions({
				imagePortraitX,
				imagePortraitY,
				imageLandscapeX,
				imageLandscapeY,
				videoPortraitX,
				videoPortraitY,
				videoLandscapeX,
				videoLandscapeY
			})
		)
	);

	function beginDrag(media: HomeMediaKind, event: PointerEvent): void {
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
		const overflow = measureHomeMediaDragOverflow(
			{ width: rect.width, height: rect.height },
			{ width: naturalWidth, height: naturalHeight }
		);
		if (!overflow) return;
		const start = getHomeMediaPosition(positions, media, orientation);
		const startX = event.clientX;
		const startY = event.clientY;
		const onMove = (moveEvent: PointerEvent) => {
			positions = applyHomeMediaDrag(
				positions,
				media,
				orientation,
				start,
				moveEvent.clientX - startX,
				moveEvent.clientY - startY,
				overflow
			);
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
		positions = fitVideoToHomeMediaPositions(positions);
		notifyAutosave(rootEl);
	}

	function resetToCenter(): void {
		positions = resetHomeMediaPositions();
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
			{#each orientations as value (value)}
				<button
					type="button"
					class="rounded px-2 py-1 text-[11px] {orientation === value
						? 'bg-background text-foreground shadow-sm'
						: 'text-muted-foreground'}"
					onclick={() => (orientation = value)}
					>{value === 'portrait'
						? adminStrings.homeMediaPortrait
						: adminStrings.homeMediaLandscape}</button
				>
			{/each}
		</div>
	</div>

	<div class="grid grid-cols-2 gap-3">
		{#each mediaKinds as media (media)}
			{@const point = getHomeMediaPosition(positions, media, orientation)}
			<div class="space-y-1">
				<p class="text-[11px] font-medium">
					{media === 'image' ? adminStrings.homeMediaImageLabel : adminStrings.homeMediaVideoLabel}
				</p>
				<HomeMediaPositionPreview
					{media}
					url={media === 'image' ? imageUrl : videoUrl}
					{orientation}
					position={point}
					ariaLabel={media === 'image'
						? adminStrings.homeMediaImageDragAria
						: adminStrings.homeMediaVideoDragAria}
					emptyLabel={media === 'image'
						? adminStrings.homeMediaUploadImageFirst
						: adminStrings.homeMediaUploadVideoFirst}
					onPointerDown={(event) => beginDrag(media, event)}
				/>
				<p class="text-center text-[10px] text-muted-foreground">
					X {point.x}% · Y {point.y}%
				</p>
			</div>
		{/each}
	</div>

	<div class="flex flex-wrap items-center gap-2">
		<Button type="button" size="sm" variant="outline" onclick={fitVideoToImage}
			>{adminStrings.homeMediaFitVideoBtn}</Button
		>
		<Button type="button" size="sm" variant="ghost" onclick={resetToCenter}
			>{adminStrings.homeMediaResetCenterBtn}</Button
		>
	</div>

	{#each mediaKinds as media (media)}
		{#each orientations as value (value)}
			{@const cell = getHomeMediaPosition(positions, media, value)}
			<input type="hidden" name={homeMediaFieldName(media, value, 'x')} value={cell.x} />
			<input type="hidden" name={homeMediaFieldName(media, value, 'y')} value={cell.y} />
		{/each}
	{/each}
</div>
