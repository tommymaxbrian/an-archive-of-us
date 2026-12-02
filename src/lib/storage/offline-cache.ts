/**
 * Управление офлайн-кэшем (тем, что сохранил Service Worker).
 * Используется в будущем экране настроек и описано в docs/OFFLINE-GUIDE.md.
 */

/** Заранее сохранить большие файлы (видео/музыку) для офлайна — по желанию пользователя */
export async function saveMediaForOffline(urls: string[]): Promise<number> {
	if (typeof caches === 'undefined') return 0;
	const cache = await caches.open('aaou-media-v1');
	let saved = 0;
	for (const url of urls) {
		try {
			await cache.add(url);
			saved++;
		} catch {
			/* файл не найден или нет сети — пропускаем */
		}
	}
	return saved;
}

/** Полностью очистить офлайн-кэш сайта (прогресс пасхалок НЕ удаляется) */
export async function clearOfflineCache(): Promise<void> {
	if (typeof caches === 'undefined') return;
	const keys = await caches.keys();
	await Promise.all(keys.filter((k) => k.startsWith('aaou-')).map((k) => caches.delete(k)));
}

/** Сколько места занимает сайт на устройстве (примерно), в мегабайтах */
export async function estimateStorageMB(): Promise<number | null> {
	if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
	const { usage } = await navigator.storage.estimate();
	return usage ? Math.round((usage / 1024 / 1024) * 10) / 10 : 0;
}
