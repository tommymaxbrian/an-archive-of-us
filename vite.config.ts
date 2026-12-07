import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, type Plugin } from 'vite';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * BASE_PATH — подпапка, в которой сайт живёт на хостинге.
 * Локально она пустая (сайт открывается на http://localhost:5173/).
 * На GitHub Pages её выставляет workflow: "/<имя-репозитория>".
 */
const base = (process.env.BASE_PATH ?? '').replace(/\/$/, '') as '' | `/${string}`;

/**
 * Отдельные HTML-страницы в static/ (например static/balcony/index.html):
 * на GitHub Pages адрес /balcony/ открывает их сам, а dev-сервер — нет (выдаёт 404 SvelteKit).
 * Здесь dev-сервер и preview подставляют index.html для адреса-папки, если такой файл есть.
 */
const staticDirIndex: Plugin = {
	name: 'static-dir-index',
	configureServer(server) {
		server.middlewares.use((req, _res, next) => {
			const [path, query] = (req.url ?? '').split('?');
			const rel = path.slice(base.length);
			if (rel.length > 1 && !rel.includes('.')) {
				const dir = rel.replace(/^\/|\/$/g, '');
				if (dir && existsSync(join('static', dir, 'index.html'))) {
					// без слэша на конце относительные пути страницы (../media/…) сломались бы
					if (!path.endsWith('/')) { _res.statusCode = 301; _res.setHeader('Location', path + '/' + (query ? '?' + query : '')); return _res.end(); }
					req.url = path + 'index.html' + (query ? '?' + query : '');
				}
			}
			next();
		});
	}
};

export default defineConfig({
	plugins: [
		staticDirIndex,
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
