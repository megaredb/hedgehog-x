import {
	computeVolumePopupPlacement,
	isVolumePopupPointer,
	type VolumePopupPlacement
} from './book-page';

/**
 * Shared hover/long-press controller for book and volume catalog cards.
 * Keeps the floating preview open long enough to move the pointer into it.
 */
export function createBookHoverPreviewController<T>() {
	let hovered = $state<T | null>(null);
	let placement = $state<VolumePopupPlacement | null>(null);
	let mobileItem = $state<T | null>(null);
	let hideTimer: ReturnType<typeof setTimeout> | undefined;
	let longPressTimer: ReturnType<typeof setTimeout> | undefined;
	let longPressOrigin: { x: number; y: number } | null = null;
	let suppressClick = false;

	function clearHideTimer() {
		if (hideTimer !== undefined) clearTimeout(hideTimer);
		hideTimer = undefined;
	}

	function showHover(event: PointerEvent, item: T) {
		if (!isVolumePopupPointer(event.pointerType)) return;
		clearHideTimer();
		const target = event.currentTarget;
		if (!(target instanceof HTMLElement)) return;
		hovered = item;
		placement = computeVolumePopupPlacement(
			target.getBoundingClientRect(),
			window.innerWidth,
			window.innerHeight
		);
	}

	function clearLongPress() {
		if (longPressTimer !== undefined) clearTimeout(longPressTimer);
		longPressTimer = undefined;
		longPressOrigin = null;
	}

	function hideHover() {
		clearHideTimer();
		hovered = null;
		placement = null;
	}

	function scheduleHideHover() {
		clearHideTimer();
		hideTimer = setTimeout(hideHover, 180);
	}

	function cancelHideHover() {
		clearHideTimer();
	}

	function beginPress(event: PointerEvent, item: T) {
		if (isVolumePopupPointer(event.pointerType)) {
			hideHover();
			return;
		}
		if (!event.isPrimary || event.button !== 0) return;
		clearLongPress();
		longPressOrigin = { x: event.clientX, y: event.clientY };
		longPressTimer = setTimeout(() => {
			longPressTimer = undefined;
			longPressOrigin = null;
			hideHover();
			suppressClick = true;
			mobileItem = item;
			setTimeout(() => {
				suppressClick = false;
			}, 1500);
		}, 550);
	}

	function movePress(event: PointerEvent) {
		if (!longPressOrigin) return;
		if (Math.hypot(event.clientX - longPressOrigin.x, event.clientY - longPressOrigin.y) > 10) {
			clearLongPress();
		}
	}

	function handlePointerLeave(event: PointerEvent) {
		if (isVolumePopupPointer(event.pointerType)) scheduleHideHover();
		else clearLongPress();
	}

	function handleClick(event: MouseEvent) {
		if (!suppressClick) return;
		event.preventDefault();
		event.stopPropagation();
		suppressClick = false;
	}

	function handleContextMenu(event: MouseEvent) {
		if (window.matchMedia('(pointer: coarse)').matches) event.preventDefault();
	}

	function closeMobilePreview() {
		mobileItem = null;
	}

	$effect(() => {
		if (placement === null) return;
		const close = () => hideHover();
		window.addEventListener('scroll', close, { passive: true, capture: true });
		window.addEventListener('resize', close);
		return () => {
			window.removeEventListener('scroll', close, true);
			window.removeEventListener('resize', close);
		};
	});

	$effect(() => {
		return () => {
			clearHideTimer();
			clearLongPress();
		};
	});

	return {
		get hovered() {
			return hovered;
		},
		get placement() {
			return placement;
		},
		get mobileItem() {
			return mobileItem;
		},
		showHover,
		scheduleHideHover,
		cancelHideHover,
		hideHover,
		beginPress,
		movePress,
		handlePointerLeave,
		handleClick,
		handleContextMenu,
		clearLongPress,
		closeMobilePreview
	};
}
