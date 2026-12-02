import { asset } from '$app/paths';

/**
 * Превращает путь из JSON ("media/photos/a.webp") в правильный адрес
 * с учётом подпапки сайта на GitHub Pages. Всегда используйте эту функцию
 * для src картинок, видео и звуков из static/.
 */
export function media(path: string): string {
	const clean = path.replace(/^\/+/, '');
	return asset(clean as Parameters<typeof asset>[0]);
}

/** Форматирует дату ГГГГ-ММ-ДД в архивный вид: 14.03.2025 */
export function archiveDate(iso?: string): string {
	if (!iso) return '';
	const [y, m, d] = iso.split('-');
	return [d, m, y].filter(Boolean).join('.');
}
