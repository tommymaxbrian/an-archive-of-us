/**
 * Мультсцены в стиле бумажной перекладки: персонажи (content/cartoon/cast.json)
 * и сцены (content/cartoon/<сцена>.json). Здесь — типы и список сцен.
 * Новая сцена: JSON со сценарием + комната в rooms/ + строка в scenes ниже.
 */
import castJson from '#content/cartoon/cast.json';
import partyJson from '#content/cartoon/party.json';

/** [x, y] или [x, y, поворот кисти в градусах] — в пикселях картинки персонажа */
export type Pt = [number, number] | [number, number, number];

export interface Eye {
	x: number;
	y: number;
	r?: number;
	rx?: number;
	ry?: number;
	px?: number;
	py?: number;
}
export interface Hand {
	x: number;
	y: number;
	r: number;
	cuff: [number, number];
	sleeve: string;
	patch: [number, number, number];
	poses: Record<string, Pt>;
}
export interface CastMember {
	label: string;
	src: string;
	w: number;
	h: number;
	height: number;
	skin: string;
	eyeWhite?: string;
	pupil?: number;
	pupils?: boolean;
	eyes: Eye[];
	mouth: { x: number; y: number; w: number; openByDefault?: boolean };
	hands: Partial<Record<'L' | 'R', Hand>>;
	smoke?: [number, number];
	/** где появляются «Zzz» во сне: доли ширины/высоты картинки и направление (1 — вправо, -1 — влево) */
	zzz?: [number, number, number];
	bubble: { dx: number };
}

export interface SceneActor {
	id: string;
	x: number;
	y: number;
	z: number;
	/** в какой руке с самого начала банка */
	can?: 'L' | 'R';
}
export interface Cue {
	t: number;
	who: string;
	do: 'look' | 'say' | 'laugh' | 'lids' | 'hand' | 'drink' | 'walk' | 'dance' | 'drag' | 'sleep' | 'wake' | 'drop' | 'pickup' | 'sfx';
	at?: string;
	text?: string;
	dur?: number;
	state?: 'open' | 'half' | 'closed';
	hand?: 'L' | 'R';
	pose?: string;
	to?: number;
	x?: number;
	y?: number;
	/** голос реплики: имя файла (без расширения) из content/cartoon/voice/ */
	voice?: string;
	/** громкость голоса относительно звуков интерфейса */
	gain?: number;
}
export interface SceneDef {
	room: 'party';
	label: string;
	duration: number;
	still: number;
	focus: [number, number];
	actors: SceneActor[];
	script: Cue[];
}

export const cast = castJson as unknown as Record<string, CastMember>;
export const scenes: Record<string, SceneDef> = {
	party: partyJson as unknown as SceneDef
};

/** Размер сцены в «единицах» (вся сцена масштабируется под окно) */
export const STAGE = { w: 1600, h: 900 } as const;

/** Масштаб персонажа: из пикселей картинки в единицы сцены */
export function kOf(c: CastMember): number {
	return c.height / c.h;
}

/**
 * Голоса персонажей: content/cartoon/voice/*.{wav,mp3,ogg,m4a}. Папка НЕ в git (личные голоса):
 * если файла нет (например, на опубликованном сайте), сцена просто идёт без звука.
 */
const voiceFiles = import.meta.glob('/content/cartoon/voice/*.{wav,mp3,ogg,m4a}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export function voiceUrl(name: string): string | undefined {
	const key = Object.keys(voiceFiles).find((k) => k.split('/').pop()?.replace(/\.[^.]+$/, '') === name);
	return key ? voiceFiles[key] : undefined;
}
