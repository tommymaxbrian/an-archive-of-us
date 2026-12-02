import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

/**
 * BASE_PATH — подпапка, в которой сайт живёт на хостинге.
 * Локально она пустая (сайт открывается на http://localhost:5173/).
 * На GitHub Pages её выставляет workflow: "/<имя-репозитория>".
 */
const base = (process.env.BASE_PATH ?? '').replace(/\/$/, '') as '' | `/${string}`;

export default defineConfig({
	plugins: [
		sveltekit({
			adapter: adapter({
				pages: 'build',
				assets: 'build',
				// GitHub Pages показывает 404.html для неизвестных адресов —
				// SvelteKit использует его как запасную страницу.
				fallback: '404.html',
				precompress: false,
				strict: true
			}),
			paths: {
				base,
				relative: true
			},
			prerender: {
				handleHttpError: 'fail',
				handleMissingId: 'warn'
			}
		})
	],
	server: {
		port: 5173,
		strictPort: false
	},
	preview: {
		port: 4173
	},
	build: {
		// Не встраивать картинки внутрь JS — пусть остаются файлами и грузятся лениво.
		assetsInlineLimit: 2048
	}
});
