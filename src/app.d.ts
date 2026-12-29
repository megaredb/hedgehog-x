/// <reference types="vite-plugin-pwa/info" />
/// <reference types="vite-plugin-pwa/client" />
/// <reference types="vite-plugin-pwa/svelte" />

import type { User, Session } from 'better-auth';

// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	const __APP_BUILD_ID__: string;

	namespace App {
		interface Locals {
			user?: User & {
				role?: 'user' | 'admin' | 'author';
				customName?: string | null;
				customAvatar?: string | null;
				telegramAvatar?: string | null;
				telegramOidcUsername?: string | null;
				discordAvatar?: string | null;
				discordUsername?: string | null;
				timecodeAccess?: string | null;
				guideCompletedAt?: Date | null;
			};
			session?: Session;
		}

		interface Error {
			message: string;
			offline?: boolean;
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
