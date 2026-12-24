/**
 * Реальные размеры viewport для мобильных/ландшафтных артбордов доски.
 * Числа — CSS-пиксели устройства (не DPR): именно они попадают в iframe.
 */
export interface ViewportPreset {
	width: number;
	height: number;
	orientation: 'portrait' | 'landscape';
	device: string;
}

export const VIEWPORTS = {
	narrowShort: {
		width: 320,
		height: 568,
		orientation: 'portrait',
		device: 'компактный телефон (iPhone SE 1st gen)'
	},
	narrow: {
		width: 320,
		height: 720,
		orientation: 'portrait',
		device: 'узкий Android-экран'
	},
	phone: {
		width: 390,
		height: 844,
		orientation: 'portrait',
		device: 'iPhone 14/15'
	},
	phoneLarge: {
		width: 430,
		height: 932,
		orientation: 'portrait',
		device: 'iPhone 15 Pro Max'
	},
	tabletPortrait: {
		width: 768,
		height: 1024,
		orientation: 'portrait',
		device: 'iPad mini, портрет (md, без lg)'
	},
	landscapeSmall: {
		width: 568,
		height: 320,
		orientation: 'landscape',
		device: 'iPhone SE 1st gen, ландшафт'
	},
	landscapePhone: {
		width: 844,
		height: 390,
		orientation: 'landscape',
		device: 'iPhone 14/15, ландшафт'
	},
	landscapeLarge: {
		width: 932,
		height: 430,
		orientation: 'landscape',
		device: 'iPhone 15 Pro Max, ландшафт'
	},
	landscapeTablet: {
		width: 1024,
		height: 768,
		orientation: 'landscape',
		device: 'iPad, ландшафт — ровно порог lg'
	}
} as const satisfies Record<string, ViewportPreset>;

export type ViewportKey = keyof typeof VIEWPORTS;

/** Один артборд: реальный путь, подпись и размеры iframe. */
export interface ViewportFrame {
	path: string;
	label: string;
	width: number;
	height: number;
	variant?: 'desktop' | 'phone';
	openMenu?: boolean;
}
