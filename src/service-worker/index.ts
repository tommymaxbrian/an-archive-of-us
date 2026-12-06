/**
 * SERVICE WORKER — офлайн-режим.
 * После первого открытия сайта браузер сохраняет «оболочку»: страницы, стили,
 * скрипты, шрифты, текстуры, иконки и звуки интерфейса. Потом сайт открывается без интернета.
 *
 * Большие медиа (static/media/: фото, видео, музыка) НЕ сохраняются автоматически,
 * чтобы не переполнить телефон. Их можно сохранить вручную (см. docs/OFFLINE-GUIDE.md),
 * тогда они попадают в отдельный кэш aaou-media-v1 и тоже работают офлайн.
 */
import { self as sw } from '$app/service-worker';
import { immutable, assets, prerendered } from '$app/manifest';
import { version } from '$app/env';

const SHELL_CACHE = `aaou-shell-${version}`;
const MEDIA_CACHE = 'aaou-media-v1';

const scope = sw.registration.scope; // например https://name.github.io/an-archive-of-us/
const url = (p: string) => new URL(p.replace(/^\/+/, ''), scope).href;

const MEDIA_PREFIX = new URL(url('media/')).pathname;
const isMedia = (pathname: string) => pathname.startsWith(MEDIA_PREFIX);
// картинки интерфейса: заглушки макета и радио с кассетой (не музыка!) — сохраняются сразу
const isUiMedia = (p: string) => p.startsWith('media/mockup/') || /^media\/radio\/[^/]+\.(png|webp)$/.test(p);

const SHELL = [
	...immutable.map((f) => url(f.path)),
	...assets
		.map((f) => f.path.replace(/^\/+/, ''))
		// без больших медиа и без служебных файлов (.gitkeep, .nojekyll)
		// картинки интерфейса (isUiMedia, меньше 2 МБ) сохраняем сразу
		.filter((p) => (!p.startsWith('media/') || isUiMedia(p)) && !p.split('/').some((part) => part.startsWith('.')))
		.map(url),
	...prerendered.map((f) => url(f.path))
];

sw.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(SHELL_CACHE)
			// Каждый файл сохраняется отдельно: один недоступный файл не ломает весь офлайн-режим
			.then((cache) =>
				Promise.allSettled([...new Set(SHELL)].map((u) => cache.add(u))).then((results) => {
					const failed = results.filter((r) => r.status === 'rejected').length;
					if (failed) console.warn(`[sw] не удалось сохранить офлайн ${failed} файл(ов)`);
				})
			)
			.then(() => sw.skipWaiting())
	);
});

sw.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) => Promise.all(keys.filter((k) => k.startsWith('aaou-shell-') && k !== SHELL_CACHE).map((k) => caches.delete(k))))
			.then(() => sw.clients.claim())
	);
});

sw.addEventListener('fetch', (event) => {
	const req = event.request;
	if (req.method !== 'GET') return;
	if (req.headers.has('range')) return; // видео/аудио по частям — отдаём браузеру напрямую
	const reqUrl = new URL(req.url);
	if (reqUrl.origin !== sw.location.origin) return;

	// Медиа: только если пользователь сохранил его заранее, иначе — из сети
	if (isMedia(reqUrl.pathname) && !isUiMedia(reqUrl.pathname.slice(MEDIA_PREFIX.length - 'media/'.length))) {
		event.respondWith(caches.match(req, { cacheName: MEDIA_CACHE, ignoreVary: true }).then((hit) => hit ?? fetch(req)));
		return;
	}

	// Страницы: сначала сеть (чтобы видеть обновления), без сети — сохранённая копия
	if (req.mode === 'navigate') {
		event.respondWith(
			fetch(req).catch(async () => (await caches.match(req, { ignoreSearch: true })) ?? (await caches.match(url('404.html'))) ?? Response.error())
		);
		return;
	}

	// Всё остальное (скрипты, стили, шрифты): сначала кэш — это быстро и работает офлайн
	// ignoreVary: сервер может пометить ответ «Vary: Origin», а скрипты-модули шлют заголовок Origin —
	// без этого сохранённый файл не находится и сайт без интернета не оживает
	event.respondWith(caches.match(req, { ignoreVary: true }).then((hit) => hit ?? fetch(req)));
});
