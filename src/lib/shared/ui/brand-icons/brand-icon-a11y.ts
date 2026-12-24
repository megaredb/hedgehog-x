export interface BrandIconA11y {
	role: 'img' | undefined;
	'aria-label': string | undefined;
	'aria-hidden': 'true' | undefined;
}

/**
 * Бренд-иконка получает доступное имя только когда она смысловая.
 * Рядом с текстом/подписью она декоративна и не озвучивается повторно.
 */
export function brandIconA11y(label: string, decorative = false): BrandIconA11y {
	if (decorative) {
		return { role: undefined, 'aria-label': undefined, 'aria-hidden': 'true' };
	}
	return { role: 'img', 'aria-label': label, 'aria-hidden': undefined };
}
