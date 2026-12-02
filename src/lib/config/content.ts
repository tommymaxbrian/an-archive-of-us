/**
 * Загрузка воспоминаний из content/memories/*.json.
 * Каждый файл = одна глава (имя файла = slug главы).
 * Файлы, начинающиеся с "_", — шаблоны, они не загружаются.
 */
export type MemoryType = 'photo' | 'video' | 'voice' | 'audio' | 'note' | 'screenshot' | 'scan' | 'artifact';

export interface Memory {
	id: string;
	type: MemoryType;
	date?: string;
	title?: string;
	text?: string;
	caption?: string;
	src?: string;
	alt?: string;
	poster?: string;
	width?: number;
	height?: number;
	duration?: string;
	handwritten?: boolean;
	tags?: string[];
}

const files = import.meta.glob<{ memories: Memory[] }>('/content/memories/[!_]*.json', {
	eager: true,
	import: 'default'
});

const bySlug: Record<string, Memory[]> = {};
for (const [path, file] of Object.entries(files)) {
	const slug = path.split('/').pop()!.replace(/\.json$/, '');
	bySlug[slug] = file.memories ?? [];
}

export function getMemories(chapterSlug: string): Memory[] {
	return bySlug[chapterSlug] ?? [];
}
