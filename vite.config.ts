import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import { SvelteKitPWA } from '@vite-pwa/sveltekit';
import {
	CSP_CONNECT_SOURCES,
	CSP_EXTERNAL_MEDIA_SOURCES,
	CSP_FRAME_SOURCES,
	CSP_SCRIPT_SOURCES,
	CSP_STYLE_SOURCES
} from './src/lib/server/csp-policy';

export default defineConfig({
	define: {
		// Bump the service-worker URL on every build. This bypasses stale CDN/
		// browser copies of service-worker.js after a deployment.
		__APP_BUILD_ID__: JSON.stringify(process.env.GITHUB_SHA ?? Date.now().toString(36))
	},
	plugins: [
		tailwindcss(),

		sveltekit({
			// Local HTTPS dev/preview domains are served through Traefik; ORIGIN may
			// still point at localhost. Allow their browser form posts explicitly.
			csrf: {
				trustedOrigins: [
					'https://hedgehog-inc.localhost',
					'https://ru.hedgehog-inc.localhost',
					'https://dev.hedgehog-inc.localhost',
					'https://ru-dev.hedgehog-inc.localhost',
					'https://test.hedgehog-inc.localhost',
					'https://ru-test.hedgehog-inc.localhost',
					'https://preview.hedgehog-inc.localhost',
					'https://ru-preview.hedgehog-inc.localhost',
					'https://hedgehog-inc.one',
					'https://ru.hedgehog-inc.one'
				]
			},
			csp: {
				mode: 'auto',
				// Explicit allowlists live in src/lib/server/csp-policy.ts. SvelteKit keeps
				// nonce-protected inline scripts; hooks.server.ts adds env-configured
				// Umami hosts and media/R2 origins to script-src/connect-src at runtime.
				directives: {
					'default-src': ['self'],
					'script-src': [...CSP_SCRIPT_SOURCES],
					// Svelte 5 emits fixed onload/onerror hydration handlers;
					// @tonconnect/ui sets empty ontouchstart="" on <body> for iOS :active styles.
					'script-src-attr': [
						'unsafe-hashes',
						'sha256-7dQwUgLau1NFCCGjfn9FsYptB6ZtWxJin6VohGIu20I=',
						'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='
					],
					'style-src': [...CSP_STYLE_SOURCES],
					'img-src': [...CSP_EXTERNAL_MEDIA_SOURCES],
					'media-src': [...CSP_EXTERNAL_MEDIA_SOURCES],
					'connect-src': [...CSP_CONNECT_SOURCES],
					'font-src': ['self', 'data:'],
					'frame-src': [...CSP_FRAME_SOURCES],
					'object-src': ['none'],
					'base-uri': ['self'],
					'form-action': ['self', 'https://t.me', 'https://oauth.telegram.org'],
					'frame-ancestors': ['none']
				}
			},
			compilerOptions: {
				runes: ({ filename }) =>
					filename ? (filename.split(/[/\\]/).includes('node_modules') ? undefined : true) : true
			},
			adapter: adapter(),
			typescript: {
				config: (config) => {
					config.include.push('../drizzle.config.ts');
				}
			},
			serviceWorker: {
				register: false
			},
			paths: {
				relative: false
			}
		}),

		SvelteKitPWA({
			strategies: 'injectManifest',
			injectRegister: null,
			srcDir: 'src',
			filename: 'service-worker.ts',

			injectManifest: {
				globPatterns: [
					'client/**/*.{js,css,ico,png,svg,webp,webmanifest}',
					'prerendered/**/*.{html,json}'
				],
				// iOS can time out installing a worker that precaches every route
				// chunk. Keep the app shell in precache and cache route chunks on demand.
				globIgnores: ['client/_app/immutable/nodes/**', 'client/_app/immutable/chunks/**']
			},

			manifest: {
				name: 'HEDGEHOG.INC',
				short_name: 'HEDGEHOG.INC',
				description: 'Аудиокниги от HEDGEHOG.INC',
				lang: 'ru',
				dir: 'ltr',
				display: 'standalone',
				display_override: ['standalone', 'minimal-ui'],
				orientation: 'any',
				categories: ['books', 'entertainment'],
				theme_color: '#09090b',
				background_color: '#09090b',
				start_url: '/',
				scope: '/',
				id: '/',
				screenshots: [
					{
						src: 'screenshot-1920x1080.webp',
						sizes: '1920x1080',
						type: 'image/webp',
						form_factor: 'wide',
						label: 'Главная: аудиокнига дня'
					},
					{
						src: 'screenshot-1170x2532.webp',
						sizes: '1170x2532',
						type: 'image/webp',
						form_factor: 'narrow',
						label: 'Главная на телефоне'
					}
				],
				shortcuts: [
					{ name: 'Каталог', url: '/books', description: 'Все аудиокниги' },
					{ name: 'Трансляции', url: '/broadcasts', description: 'Эфиры и записи' },
					{ name: 'Загрузки', url: '/downloads', description: 'Скачанные главы' }
				],
				icons: [
					{ src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png', purpose: 'any' },
					{ src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
					{ src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
					{
						src: 'apple-touch-icon-180x180.png',
						sizes: '180x180',
						type: 'image/png',
						purpose: 'any'
					},
					{
						src: 'maskable-icon-512x512.png',
						sizes: '512x512',
						type: 'image/png',
						purpose: 'maskable'
					}
				]
			}
		})
	],
	server: {
		allowedHosts: [
			'.hedgehog-inc.localhost',
			'.hedgehog-inc.one',
			...(process.env.DEV_ALLOWED_HOSTS
				? process.env.DEV_ALLOWED_HOSTS.split(',')
						.map((host) => host.trim())
						.filter(Boolean)
				: [])
		]
	},
	ssr: {
		noExternal: ['bits-ui']
	}
});
