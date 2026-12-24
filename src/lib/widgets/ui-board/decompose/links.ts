import { resolve } from '$app/paths';
import type { DecomposeKind, DecomposeManifest } from './types';

/** In-app URL of a manifest's decompose page. */
export function decomposeHref(kind: DecomposeKind, id: string): string {
	return resolve('/dev/ui-board/decompose/[kind]/[id]', { kind, id });
}

export function decomposeManifestHref(manifest: DecomposeManifest): string {
	return decomposeHref(manifest.kind, manifest.id);
}

export function decomposeIndexHref(): string {
	return resolve('/dev/ui-board/decompose');
}

export function uiBoardHref(): string {
	return resolve('/dev/ui-board');
}
