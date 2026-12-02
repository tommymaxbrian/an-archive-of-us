/**
 * Реестр глав. Данные берутся из content/chapters/chapters.json,
 * здесь только типы и удобные функции.
 */
import data from '#content/chapters/chapters.json';

export interface ChapterTheme {
	bg: string;
	text: string;
	accent: string;
}

export interface Chapter {
	slug: string;
	number: string;
	title: string;
	subtitle: string;
	description: string;
	theme: ChapterTheme;
	hidden: boolean;
}

export const chapters: Chapter[] = data.chapters;

export function getChapter(slug: string): Chapter {
	const chapter = chapters.find((c) => c.slug === slug);
	if (!chapter) throw new Error(`Глава "${slug}" не найдена в content/chapters/chapters.json`);
	return chapter;
}

/** Соседние главы — для кнопок «назад / дальше» */
export function getNeighbours(slug: string, visible: Chapter[] = chapters) {
	const i = visible.findIndex((c) => c.slug === slug);
	return {
		prev: i > 0 ? visible[i - 1] : null,
		next: i >= 0 && i < visible.length - 1 ? visible[i + 1] : null
	};
}
