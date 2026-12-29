/** `after` hook shared by DB integration tests (*.db.ts). No-op without DATABASE_URL. */
export async function closeTestDatabase(): Promise<void> {
	if (!process.env.DATABASE_URL) return;
	const { closeDatabase } = await import('$lib/server/db');
	await closeDatabase();
}
