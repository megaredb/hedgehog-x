/** Trimmed string field from FormData; optionally capped to maxLength characters. */
export function formText(form: FormData, key: string, maxLength?: number): string {
	const value = String(form.get(key) ?? '').trim();
	return maxLength === undefined ? value : value.slice(0, maxLength);
}

/** Checkbox-like field: `true` and `on` count as checked; missing uses the fallback. */
export function formBool(form: FormData, key: string, fallback = false): boolean {
	const value = form.get(key);
	return value == null ? fallback : String(value) === 'true' || String(value) === 'on';
}
