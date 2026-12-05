export interface ShowcaseBook {
	id: string;
	title: string;
	description: string;
	bgImage: string | null;
	bgBlurhash?: string | null;
	bgVideo: string | null;
	bgImagePortraitX?: number;
	bgImagePortraitY?: number;
	bgImageLandscapeX?: number;
	bgImageLandscapeY?: number;
	bgVideoPortraitX?: number;
	bgVideoPortraitY?: number;
	bgVideoLandscapeX?: number;
	bgVideoLandscapeY?: number;
}
