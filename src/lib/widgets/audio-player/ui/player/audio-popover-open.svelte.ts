const openIds = $state<Record<string, boolean>>({});

export function setAudioPopoverOpen(id: string, open: boolean) {
	openIds[id] = open;
}

export function isAnyAudioPopoverOpen(): boolean {
	return Object.values(openIds).some(Boolean);
}
