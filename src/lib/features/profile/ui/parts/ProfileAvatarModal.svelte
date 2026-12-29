<script lang="ts">
	import { BaseModal } from '$lib/shared/ui/overlay';
	import { Button } from '$lib/shared/ui/button';
	import { strings } from '$lib/shared/constants';
	import {
		AVATAR_CROP_MAX_ZOOM,
		AVATAR_CROP_MIN_ZOOM,
		avatarCropBaseScale,
		clampAvatarCropOffset,
		createCroppedAvatarFile,
		setAvatarCropZoom
	} from './avatar-crop';

	interface Props {
		open: boolean;
		file: File | null;
		userImage?: string | null;
		online: boolean;
		/** Saves the avatar payload and returns an error message, or null on success. */
		onSave: (payload: { file: File | null; removeAvatar: boolean }) => Promise<string | null>;
	}

	let { open = $bindable(false), file, userImage = null, online, onSave }: Props = $props();

	let preview = $state<string | null>(null);
	let avatarDims = $state<{ width: number; height: number } | null>(null);
	let avatarCropZoom = $state(1);
	let avatarCropOffset = $state({ x: 0, y: 0 });
	let avatarCropLoading = $state(false);
	let avatarCropError = $state(false);
	let avatarCropSource: HTMLImageElement | null = null;
	let avatarCropDrag: {
		pointerId: number;
		startX: number;
		startY: number;
		originX: number;
		originY: number;
	} | null = null;
	let avatarCropPointers = $state<Array<{ id: number; x: number; y: number }>>([]);
	let avatarCropPinch: { distance: number; zoom: number } | null = null;
	const AVATAR_CROP_VIEWPORT = 256;
	let saving = $state(false);
	let error = $state<string | null>(null);

	$effect(() => {
		if (!open) {
			error = null;
			return;
		}
		const next = file;
		if (!next) return;
		error = null;
		resetAvatarCrop();
		const url = URL.createObjectURL(next);
		preview = url;
		avatarCropLoading = true;
		const image = new Image();
		image.onload = () => {
			if (preview !== url) return;
			avatarDims = { width: image.naturalWidth, height: image.naturalHeight };
			avatarCropSource = image;
			avatarCropLoading = false;
		};
		image.onerror = () => {
			if (preview !== url) return;
			avatarCropLoading = false;
			avatarCropError = true;
		};
		image.src = url;
		return () => {
			URL.revokeObjectURL(url);
			if (preview === url) preview = null;
		};
	});

	function resetAvatarCrop() {
		avatarDims = null;
		avatarCropZoom = 1;
		avatarCropOffset = { x: 0, y: 0 };
		avatarCropLoading = false;
		avatarCropError = false;
		avatarCropSource = null;
		avatarCropDrag = null;
		avatarCropPointers = [];
		avatarCropPinch = null;
	}

	const avatarCropScale = $derived(
		avatarDims
			? avatarCropBaseScale(avatarDims.width, avatarDims.height, AVATAR_CROP_VIEWPORT) *
					avatarCropZoom
			: 1
	);

	function applyAvatarCropZoom(next: number) {
		if (!avatarDims) return;
		const result = setAvatarCropZoom(
			{ zoom: avatarCropZoom, offsetX: avatarCropOffset.x, offsetY: avatarCropOffset.y },
			next,
			avatarDims.width,
			avatarDims.height,
			AVATAR_CROP_VIEWPORT
		);
		avatarCropZoom = result.zoom;
		avatarCropOffset = { x: result.offsetX, y: result.offsetY };
	}

	function resetAvatarCropView() {
		if (!avatarDims) return;
		avatarCropZoom = 1;
		avatarCropOffset = { x: 0, y: 0 };
	}

	function avatarCropDistance(points: Array<{ x: number; y: number }>): number {
		const [first, second] = points;
		if (!first || !second) return 1;
		return Math.max(1, Math.hypot(second.x - first.x, second.y - first.y));
	}

	function handleAvatarCropPointerDown(event: PointerEvent) {
		if (!avatarDims || (event.pointerType === 'mouse' && event.button !== 0)) return;
		event.preventDefault();
		try {
			(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		} catch {
			// Synthetic pointer events have no active pointer to capture.
		}
		avatarCropPointers = [
			...avatarCropPointers.filter((pointer) => pointer.id !== event.pointerId),
			{ id: event.pointerId, x: event.clientX, y: event.clientY }
		];
		if (avatarCropPointers.length === 1) {
			avatarCropPinch = null;
			avatarCropDrag = {
				pointerId: event.pointerId,
				startX: event.clientX,
				startY: event.clientY,
				originX: avatarCropOffset.x,
				originY: avatarCropOffset.y
			};
		} else if (avatarCropPointers.length >= 2) {
			avatarCropDrag = null;
			avatarCropPinch = {
				distance: avatarCropDistance(avatarCropPointers),
				zoom: avatarCropZoom
			};
		}
	}

	function handleAvatarCropPointerMove(event: PointerEvent) {
		const index = avatarCropPointers.findIndex((pointer) => pointer.id === event.pointerId);
		if (!avatarDims || index < 0) return;
		event.preventDefault();
		const points = avatarCropPointers.map((pointer) =>
			pointer.id === event.pointerId ? { ...pointer, x: event.clientX, y: event.clientY } : pointer
		);
		avatarCropPointers = points;
		if (points.length >= 2 && avatarCropPinch) {
			applyAvatarCropZoom(
				avatarCropPinch.zoom * (avatarCropDistance(points) / avatarCropPinch.distance)
			);
			return;
		}
		if (!avatarCropDrag || event.pointerId !== avatarCropDrag.pointerId) return;
		avatarCropOffset = clampAvatarCropOffset(
			avatarCropDrag.originX + event.clientX - avatarCropDrag.startX,
			avatarCropDrag.originY + event.clientY - avatarCropDrag.startY,
			avatarDims.width,
			avatarDims.height,
			AVATAR_CROP_VIEWPORT,
			avatarCropZoom
		);
	}

	function handleAvatarCropPointerUp(event: PointerEvent) {
		avatarCropPointers = avatarCropPointers.filter((pointer) => pointer.id !== event.pointerId);
		try {
			(event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
		} catch {
			// Capture may already be released after pointerup.
		}
		if (avatarCropPointers.length === 1) {
			const pointer = avatarCropPointers[0];
			avatarCropPinch = null;
			avatarCropDrag = {
				pointerId: pointer.id,
				startX: pointer.x,
				startY: pointer.y,
				originX: avatarCropOffset.x,
				originY: avatarCropOffset.y
			};
		} else if (avatarCropPointers.length === 0) {
			avatarCropDrag = null;
			avatarCropPinch = null;
		}
	}

	function handleAvatarCropWheel(event: WheelEvent) {
		if (!avatarDims) return;
		event.preventDefault();
		applyAvatarCropZoom(avatarCropZoom - Math.sign(event.deltaY) * 0.12);
	}

	async function restorePlatformAvatar() {
		if (saving || !online) return;
		saving = true;
		error = null;
		try {
			const message = await onSave({ file: null, removeAvatar: true });
			if (message) {
				error = message;
				return;
			}
			open = false;
		} finally {
			saving = false;
		}
	}

	async function save() {
		if (saving || !online || !file) return;
		saving = true;
		error = null;
		try {
			let uploadFile = file;
			if (file && avatarDims && avatarCropSource) {
				uploadFile =
					(await createCroppedAvatarFile(
						avatarCropSource,
						{ zoom: avatarCropZoom, offsetX: avatarCropOffset.x, offsetY: avatarCropOffset.y },
						AVATAR_CROP_VIEWPORT
					)) ?? file;
			}
			const message = await onSave({ file: uploadFile, removeAvatar: false });
			if (message) {
				error = message;
				return;
			}
			open = false;
		} finally {
			saving = false;
		}
	}
</script>

<BaseModal
	bind:open
	mobileDrawer
	title={strings.profile.editProfileTitle}
	description={strings.profile.editProfileDesc}
	widthClass="sm:max-w-md"
>
	<div class="space-y-4">
		{#if preview}
			<section
				data-slot="avatar-crop-editor"
				class="flex flex-col items-center gap-3 rounded-2xl border border-border/60 bg-muted/20 p-3"
			>
				<div
					data-slot="avatar-crop-viewport"
					class="relative h-[420px] w-full max-w-[320px] touch-none overflow-hidden rounded-2xl bg-black/70 select-none"
					role="group"
					aria-label={strings.profile.avatarCropAria}
					onpointerdown={handleAvatarCropPointerDown}
					onpointermove={handleAvatarCropPointerMove}
					onpointerup={handleAvatarCropPointerUp}
					onpointercancel={handleAvatarCropPointerUp}
					onwheel={handleAvatarCropWheel}
				>
					{#if avatarDims}
						<img
							data-slot="avatar-crop-image"
							src={preview}
							alt=""
							draggable="false"
							class="pointer-events-none absolute top-1/2 left-1/2 max-w-none select-none"
							style="width: {avatarDims.width * avatarCropScale}px; height: {avatarDims.height *
								avatarCropScale}px; transform: translate(calc(-50% + {avatarCropOffset.x}px), calc(-50% + {avatarCropOffset.y}px));"
						/>
						<div
							data-slot="avatar-crop-mask"
							class="pointer-events-none absolute top-1/2 left-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.58)]"
							aria-hidden="true"
						></div>
					{:else if avatarCropError}
						<p
							class="flex h-full items-center justify-center px-6 text-center text-xs text-destructive"
						>
							{strings.profile.avatarCropError}
						</p>
					{:else if avatarCropLoading}
						<p
							class="flex h-full items-center justify-center px-6 text-center text-xs text-muted-foreground"
						>
							{strings.profile.avatarCropLoading}
						</p>
					{/if}
				</div>
				<p class="max-w-sm text-center text-[11px] text-muted-foreground">
					{strings.profile.avatarCropHint}
				</p>
				<div class="flex w-full max-w-sm items-center gap-2">
					<span class="text-xs font-medium text-muted-foreground"
						>{strings.profile.avatarCropZoom}</span
					>
					<button
						type="button"
						class="flex size-8 cursor-pointer items-center justify-center rounded-full border border-border text-base leading-none transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
						aria-label={strings.profile.avatarCropZoomOut}
						disabled={!avatarDims || avatarCropZoom <= AVATAR_CROP_MIN_ZOOM + 0.001}
						onclick={() => applyAvatarCropZoom(avatarCropZoom - 0.15)}
					>
						−
					</button>
					<span class="w-10 text-center font-mono text-xs tabular-nums">
						{avatarCropZoom.toFixed(1)}×
					</span>
					<button
						type="button"
						class="flex size-8 cursor-pointer items-center justify-center rounded-full border border-border text-base leading-none transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
						aria-label={strings.profile.avatarCropZoomIn}
						disabled={!avatarDims || avatarCropZoom >= AVATAR_CROP_MAX_ZOOM - 0.001}
						onclick={() => applyAvatarCropZoom(avatarCropZoom + 0.15)}
					>
						+
					</button>
					<button
						type="button"
						class="ml-auto shrink-0 cursor-pointer text-[11px] text-muted-foreground underline hover:text-foreground"
						disabled={!avatarDims}
						onclick={resetAvatarCropView}
					>
						{strings.profile.avatarCropReset}
					</button>
				</div>
			</section>
		{/if}

		{#if error}
			<p class="text-sm text-destructive">{error}</p>
		{/if}

		<div class="flex flex-wrap items-center justify-end gap-2">
			{#if userImage}
				<Button
					variant="ghost"
					size="sm"
					class="mr-auto text-muted-foreground"
					onclick={restorePlatformAvatar}
					disabled={saving || !online}
				>
					{strings.profile.restorePlatformAvatarBtn}
				</Button>
			{/if}
			<Button variant="outline" onclick={() => (open = false)}>{strings.common.cancel}</Button>
			<Button onclick={save} loading={saving} disabled={saving || !online}>
				{saving ? strings.common.saving : strings.common.save}
			</Button>
		</div>
	</div>
</BaseModal>
