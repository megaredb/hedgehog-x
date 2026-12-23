import {
	flushTelegramMessageDeletions,
	flushTelegramQueue,
	type TelegramFlushResult
} from '$lib/server/telegram-notifications';
import { drainDriveImportQueue } from '$lib/server/drive/import';
import { resumeStaleTelegramStickerImports } from '$lib/server/broadcast-sticker-imports';

export interface BackgroundWorkerTickOptions {
	telegramMaxIterations?: number;
	driveMaxJobs?: number;
	stickerMaxPacks?: number;
}

export interface BackgroundWorkerTickResult {
	telegram: TelegramFlushResult | { error: string };
	telegramDeletions: true | { error: string };
	driveJobs: number | { error: string };
	stickerImports: number | { error: string };
}

function failure(error: unknown): { error: string } {
	return { error: error instanceof Error ? error.message : String(error) };
}

/**
 * One idempotent background tick shared by the cron endpoint and the polling
 * worker script. Every queue claims its rows/leases in PostgreSQL, so running
 * several app instances and worker processes concurrently is safe.
 */
export async function runBackgroundWorkerTick(
	options: BackgroundWorkerTickOptions = {}
): Promise<BackgroundWorkerTickResult> {
	const [telegram, driveJobs, stickerImports] = await Promise.all([
		flushTelegramQueue({ maxIterations: options.telegramMaxIterations ?? 25 }).catch(failure),
		drainDriveImportQueue({ maxJobs: options.driveMaxJobs ?? 5 }).catch(failure),
		resumeStaleTelegramStickerImports({ maxPacks: options.stickerMaxPacks ?? 5 }).catch(failure)
	]);
	let telegramDeletions: true | { error: string } = true;
	try {
		await flushTelegramMessageDeletions({ maxIterations: 25 });
	} catch (error) {
		telegramDeletions = failure(error);
	}
	return { telegram, telegramDeletions, driveJobs, stickerImports };
}
