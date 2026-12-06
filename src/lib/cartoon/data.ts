/**
 * Мультсцены в стиле бумажной перекладки: персонажи (content/cartoon/cast.json)
 * и сцены (content/cartoon/<сцена>.json). Здесь — типы и список сцен.
 * Новая сцена: JSON со сценарием + комната в rooms/ (и строка в rooms/index.ts) + строка в scenes ниже.
 */
import castJson from '#content/cartoon/cast.json';
import partyJson from '#content/cartoon/party.json';
import beachJson from '#content/cartoon/beach.json';
import barJson from '#content/cartoon/bar.json';
import bikesJson from '#content/cartoon/bikes.json';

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
	/** как сидеть на земле: y — линия пояса (ниже обрезается), l/r — края ног, color — цвет брюк */
	seat?: { y: number; l: number; r: number; color: string };
	/** цвет рамы велосипеда */
	bike?: string;
	bubble: { dx: number };
}

export interface SceneActor {
	id: string;
	x: number;
	y: number;
	z: number;
	/** в какой руке с самого начала предмет */
	can?: 'L' | 'R';
	/** что за предмет в руке: банка (по умолчанию) или бокал */
	item?: 'can' | 'glass';
	/** сидит на земле (ноги скрещены, y — линия пояса) */
	sit?: boolean;
	/** едет на велосипеде (y — земля под колёсами) */
	bike?: boolean;
}
export interface Cue {
	t: number;
	who: string;
	do:
		| 'look' | 'say' | 'shout' | 'laugh' | 'lids' | 'hand' | 'drink' | 'walk' | 'ride' | 'dance' | 'drag' | 'sleep' | 'wake'
		| 'drop' | 'pickup' | 'putdown' | 'sfx' | 'drunk' | 'shock' | 'hop' | 'prop';
	at?: string;
	text?: string;
	dur?: number;
	state?: 'open' | 'half' | 'closed';
	hand?: 'L' | 'R';
	pose?: string;
	to?: number;
	x?: number;
	y?: number;
	/** слой персонажа после прыжка (hop) */
	z?: number;
	/** поворот предмета (prop) или раскачка при езде (ride), градусы */
	r?: number;
	/** показать/спрятать предмет (prop) */
	show?: boolean;
	/** кадр предмета (prop): data-frame, например уровень вина в бокале */
	frame?: string;
}
export interface SceneDef {
	room: string;
	label: string;
	duration: number;
	still: number;
	focus: [number, number];
	actors: SceneActor[];
	script: Cue[];
}

export const cast = castJson as unknown as Record<string, CastMember>;
export const scenes: Record<string, SceneDef> = {
	party: partyJson as unknown as SceneDef,
	beach: beachJson as unknown as SceneDef,
	bar: barJson as unknown as SceneDef,
	bikes: bikesJson as unknown as SceneDef
};

/** Размер сцены в «единицах» (вся сцена масштабируется под окно) */
export const STAGE = { w: 1600, h: 900 } as const;

/** Масштаб персонажа: из пикселей картинки в единицы сцены */
export function kOf(c: CastMember): number {
	return c.height / c.h;
}

/** Насколько персонаж на велосипеде приподнят над землёй (единицы сцены) */
export const BIKE_LIFT = 96;

/** Высота макушки над точкой (x, y) актёра — для облачков и взгляда */
export function topOf(a: SceneActor, c: CastMember): number {
	if (a.sit && c.seat) return c.seat.y * kOf(c);
	return c.height + (a.bike ? BIKE_LIFT : 0);
}
