/**
 * Russian plural form for a count: 1 том, 2 тома, 5 томов, 21 том.
 * Returns only the noun form; the caller renders the number separately.
 */
export function pluralRu(count: number, one: string, few: string, many: string): string {
	const n = Math.abs(Math.trunc(count)) % 100;
	const n1 = n % 10;
	if (n >= 11 && n <= 14) return many;
	if (n1 === 1) return one;
	if (n1 >= 2 && n1 <= 4) return few;
	return many;
}
