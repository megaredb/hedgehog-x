/** Views the composite navigator hands to its generic adaptive drawer stack. */
export interface AdaptiveDrawerLayerView {
	/** Item id of the visible level. */
	id: string;
	/** Stable layer identity (survives replace transitions inside this layer). */
	key: number;
	/** Identity of the currently visible inner step. */
	contentKey: number;
	title: string;
	description?: string;
	canGoBack: boolean;
	disableSwipeClose: boolean;
	isRootLayer: boolean;
	height?: 'auto' | 'full';
	showCloseButton?: boolean;
	stickyFooter?: boolean;
}
