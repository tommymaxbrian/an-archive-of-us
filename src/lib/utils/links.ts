import { resolve } from '$app/paths';

/**
 * Правильная ссылка на страницу сайта с учётом подпапки на GitHub Pages.
 * Всегда пишите ссылки так:  href={link('/beginning/')}
 * (со слэшем в конце — так устроены адреса этого сайта).
 */
export function link(path: string): string {
	const withSlash = path === '/' || path.endsWith('/') || path.includes('#') || path.includes('?') ? path : `${path}/`;
	return (resolve as unknown as (p: string) => string)(withSlash);
}

export function chapterLink(slug: string): string {
	return link(`/${slug}/`);
}
