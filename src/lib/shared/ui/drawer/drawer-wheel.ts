export type DrawerWheelResolution = 'native' | 'drawer' | 'none';

export interface DrawerWheelChainNode {
	overflowY: string;
	scrollHeight: number;
	clientHeight: number;
}

/**
 * Chrome treats an overflow-y:auto node as the wheel target even when it has no
 * scrollable extent (scrollHeight === clientHeight). In a drawer that steals the
 * wheel from the actual scroll owner. Walk the chain inside the drawer body:
 * a real nested scroller keeps native behaviour; a non-scrollable overflow node
 * means the drawer body must handle the wheel itself.
 */
export function resolveDrawerWheelChain(
	chain: readonly DrawerWheelChainNode[]
): DrawerWheelResolution {
	let blockedByEmptyScroller = false;
	for (const node of chain) {
		const overflowY = node.overflowY.toLowerCase();
		if (overflowY !== 'auto' && overflowY !== 'scroll' && overflowY !== 'overlay') continue;
		if (node.scrollHeight > node.clientHeight + 1) return 'native';
		blockedByEmptyScroller = true;
	}
	return blockedByEmptyScroller ? 'drawer' : 'none';
}
