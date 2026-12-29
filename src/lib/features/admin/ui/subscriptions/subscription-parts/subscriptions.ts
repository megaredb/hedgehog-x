/** Pure helpers of the admin subscriptions page parts. */

export type SubscriptionPriceScope = 'new' | 'all';

export const DEFAULT_SUBSCRIPTION_PRICE = 7;
export const NEW_USER_GRANT_MIN_DAYS = 1;
export const NEW_USER_GRANT_MAX_DAYS = 36_500;

/** The price field starts from the saved price and falls back to 7 when it is unset. */
export function initialPriceInput(price: number): number {
	return price || DEFAULT_SUBSCRIPTION_PRICE;
}

/** Mirrors the submit guard of the price form: a finite price of at least 1 rouble. */
export function isPriceSubmittable(price: number | null | undefined): boolean {
	return typeof price === 'number' && Number.isFinite(price) && price >= 1;
}

export interface PriceScopeOption {
	value: SubscriptionPriceScope;
	label: string;
}

export function priceScopeOptions(
	newOnlyLabel: string,
	allActiveManualLabel: string
): PriceScopeOption[] {
	return [
		{ value: 'new', label: newOnlyLabel },
		{ value: 'all', label: allActiveManualLabel }
	];
}
