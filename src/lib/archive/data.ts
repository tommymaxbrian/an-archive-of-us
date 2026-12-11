/**
 * Данные архива (макет v0.4): всё читается из content/archive/*.json.
 * Компоненты берут данные отсюда, а не из JSON напрямую — здесь типы и пути к файлам.
 */
import mediaJson from '#content/archive/media.json';
import themesJson from '#content/archive/themes.json';
import glyphsJson from '#content/archive/glyphs.json';
import artifactsJson from '#content/archive/artifacts.json';
import achievementsJson from '#content/archive/achievements.json';
import foldersJson from '#content/archive/folders.json';
import storiesJson from '#content/archive/stories.json';
import pathsJson from '#content/archive/paths.json';
import iconsJson from '#content/archive/icons.json';
import mapJson from '#content/archive/map.json';
import clubJson from '#content/archive/club.json';
import radioJson from '#content/archive/radio.json';
import consoleJson from '#content/archive/console.json';
import textsJson from '#content/archive/texts.json';
import gameJson from '#content/archive/game.json';
import { media } from '#lib/utils/media.ts';
import embeds from './embeds.generated.json';
import folderFiles from './folders.generated.json';
import driveSounds from './drives.generated.json';
import clipFiles from './clips.generated.json';

export interface Theme {
	bg: string;
	grid: string;
	line: string;
	text: string;
	dim: string;
	win: string;
	strip: string;
	stripText: string;
	acc: string;
}
export type ThemeId = 'dark' | 'light' | 'night';

export interface Folder {
	name: string;
	title: string;
	place: string;
	hint: string;
	photos: string[];
	/** папка старого макета (тропинки) — в новом сценарии не показывается */
	legacy?: boolean;
	/** показывать настоящие медиа из content/media/<ключ или dir>/ */
	media?: boolean;
	/** имя папки на компьютере, если не совпадает с ключом */
	dir?: string;
	/** в папке — только ролик-видеоряд места (cuts.<ключ>, content/media/clips/<ключ>/) */
	clip?: boolean;
}

export interface StoryChoice {
	label: string;
	say?: string;
	play?: boolean;
	drink?: boolean;
}
export interface Slide {
	kind?: 'img' | 'pano' | 'drive' | 'cartoon';
	/** для kind: 'cartoon' — какая мультсцена (content/cartoon/<scene>.json) */
	scene?: string;
	img?: string;
	tc: string;
	text?: string;
	note?: string;
	choices?: StoryChoice[];
	/** для kind: 'pano' — с какого места панорамы начать (подпись из media.json → panoramas) */
	place?: string;
}
export interface Story {
	title: string;
	slides: Slide[];
	reward: { art?: string; folder?: string };
	after?: 'path';
}

export interface PathDef {
	id: string;
	label: string;
	icons: string[];
	say: string;
}
export interface IconDef {
	label: string;
	img?: string;
	glyph?: string;
	tag?: string;
}
export interface Pin {
	id: string;
	label: string;
	img: string;
	x: number;
	y: number;
}
/** Место на карте GO OUT (content/archive/map.json → places) */
export interface Place {
	id: string;
	name: string;
	kind: 'bar' | 'club' | 'trip';
	lat: number;
	lon: number;
	arrow?: 'up' | 'right';
}
export interface Npc {
	name: string;
	friend?: boolean;
	lines: string[];
	choices?: { label: string; reply: string }[];
}
export interface Station {
	name: string;
	freq: string;
}

/** Картинка по короткому имени → готовый путь с учётом подпапки сайта */
const imagePaths = mediaJson.images as Record<string, string>;
export const img = (key: string): string => (imagePaths[key] ? media(imagePaths[key]) : '');
export const panoramas = mediaJson.panoramas.map((p) => ({ label: p.label, src: media(p.src) }));

export const themes = themesJson.themes as Record<ThemeId, Theme>;
export const glyphs = glyphsJson.glyphs as Record<string, string>;
export const artifacts = artifactsJson.artifacts as Record<string, string>;
/** PNG-иконки новых артефактов (у старых — глиф) */
export const artifactImg = (id: string): string => {
	const src = (artifactsJson.images as Record<string, string>)[id];
	return src ? media(src) : '';
};
/** что это за предмет (text) и сарказм архива ниже (quip) — окно просмотра на полке */
export const artifactAbout = artifactsJson.about as Record<string, { text: string; quip: string }>;
/** артефакт-кассета → имя папки кассеты (пока не найдена — её нет в радио) */
export const artifactTapes = artifactsJson.tapes as Record<string, string>;
/** событие (place:…, room:…, story:…, drive:…) → какие артефакты оно даёт */
export const artifactTriggers = artifactsJson.triggers as Record<string, string[]>;
/** Достижения — отдельная коллекция (не артефакты): content/archive/achievements.json */
export interface Achievement {
	title: string;
	text: string;
	from: string;
	img?: string;
}
export const achievements = achievementsJson.achievements as Record<string, Achievement>;
export const achievementTriggers = achievementsJson.triggers as Record<string, string[]>;
export const achievementImg = (id: string): string => (achievements[id]?.img ? media(achievements[id].img!) : '');
export const folders = foldersJson.folders as Record<string, Folder>;
/** папки нового сценария по порядку (старые папки макета — legacy — не показываются) */
export const folderIds = Object.keys(folders).filter((k) => !folders[k].legacy);

/** Файл папки: настоящий (из content/media/<id>/ → scripts/folders.mjs) или заглушка макета */
export interface FolderFile {
	type: 'photo' | 'video';
	src: string;
	poster?: string;
	/** заглушка: «видео» без файла — картинка из макета */
	stub?: boolean;
}
/** Все файлы папки по порядку. Есть настоящие медиа — только они; нет — заглушки макета (видео-заглушка + фото). */
export function folderMedia(id: string): FolderFile[] {
	const real = (folderFiles as Record<string, FolderFile[]>)[id];
	if (real?.length) return real.map((f) => ({ ...f, src: media(f.src), poster: f.poster ? media(f.poster) : undefined }));
	const F = folders[id];
	if (!F) return [];
	// папка места на карте — один ролик (тот же, что в нарезке)
	const c = F.clip ? cuts[id] : undefined;
	if (c?.src) return [{ type: 'video', src: media(c.src), poster: c.poster ? media(c.poster) : undefined }];
	// заглушек больше нет (2026-12-11): нет материалов — папка пустая
	return [];
}
/** Обложка папки: первое фото (или кадр первого видео) */
export function folderCover(id: string): string {
	const all = folderMedia(id);
	const f = all.find((x) => x.type === 'photo') ?? all[0];
	return f ? (f.type === 'video' && f.poster ? f.poster : f.src) : '';
}
/** Подпись «N FILES · PHOTO + VIDEO» */
export function folderCount(id: string): string {
	const all = folderMedia(id);
	const v = all.filter((x) => x.type === 'video').length;
	const p = all.length - v;
	return all.length + ' FILES' + (p && v ? ' · PHOTO + VIDEO' : v ? ' · VIDEO' : ' · PHOTO');
}
export const stories = storiesJson.stories as Record<string, Story>;
export const paths = pathsJson.paths as PathDef[];
export const again = pathsJson.again as { label: string }[];
export const icons = iconsJson.icons as Record<string, IconDef>;
/** Готовые страницы из других проектов (scripts/embeds.mjs), есть только на этом компьютере */
/** Панорама комнаты 360°: иконка на столе */
export const roomIcon = embeds.room ? { ...iconsJson.extra.room, img: media('media/room-360/pano_thumb.jpg'), src: media('media/room-360/index.html') } : null;
/** «Балкон» — отдельная страница static/balcony/ (просмотр на экране старой камеры): иконка на столе, видна всегда */
export const balconyIcon = { ...iconsJson.extra.balcony, img: media(iconsJson.extra.balcony.img), href: media('balcony/index.html') }; // как файл из static/: сборка (prerender) знает файлы, но не адрес-папку
/** 3D-кольцо «tausend seelen»: открывается кнопкой подарка в финале */
export const ringPage = embeds.ring ? { src: media('media/tausend-seelen/index.html'), title: 'tausend seelen — кольцо' } : null;
export const pins = mapJson.pins as Pin[];
/** Карта GO OUT: кадр (широта/долгота) и места; x, y — проценты на картинке карты */
export const mapView = mapJson.view;
export const places = (mapJson.places as Place[]).map((p) => ({
	...p,
	x: ((p.lon - mapView.w) / (mapView.e - mapView.w)) * 100,
	y: ((mapView.n - p.lat) / (mapView.n - mapView.s)) * 100
}));
export const gtaMap = media('media/map/valencia-gta.svg');
/** ширина / высота карты — так же, как считает scripts/gta-map.mjs */
export const mapAspect = ((mapView.e - mapView.w) * Math.cos((((mapView.s + mapView.n) / 2) * Math.PI) / 180)) / (mapView.n - mapView.s);
export const npcs = clubJson.npcs as Record<string, Npc>;
export const stations = radioJson.stations as Station[];
export const sprite = consoleJson.sprite as string[];
export const texts = textsJson;

/** Подставить значения в шаблон текста: «[{name}: …]» */
export const fill = (tpl: string, vars: Record<string, string | number>) =>
	tpl.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));

/* ---------- ИГРА ЦЕЛИКОМ (content/archive/game.json, D-036) ---------- */
export interface StartEpisode {
	id: string;
	kind?: 'graffiti';
	title: string;
	tc: string;
	photos: string[];
	caption?: string;
	video?: string;
	jv: string;
}
export interface PlaceGame {
	kind: 'cut' | 'game' | 'alina' | 'instant';
	event: string;
	needs?: string;
}
export interface Cut {
	title: string;
	src: string;
	sec: number;
	note: string;
	next?: string;
	poster?: string;
	/** несколько роликов подряд (папка с роликами, scripts/clips.mjs) */
	parts?: { src: string; poster: string }[];
	/** горизонтальный кадр 16:9: вертикальное видео — узкое посередине (чилл) */
	wide?: boolean;
}
export const gameStart = gameJson.start as { title: string; episodes: StartEpisode[]; graffiti: { text: string; sub: string; need: number } };
export const gamePlaces = gameJson.places as Record<string, PlaceGame>;
// готовые ролики автора (scripts/clips.mjs ← content/media/clips/<место>/) заменяют src из game.json
const clips = clipFiles as Record<string, { src: string; poster: string; parts: { src: string; poster: string }[] }>;
export const cuts: Record<string, Cut> = Object.fromEntries(
	Object.entries(gameJson.cuts as Record<string, Cut>).map(([k, c]) => [k, clips[k] ? { ...c, src: clips[k].src, poster: clips[k].poster, parts: clips[k].parts } : c])
);
/** есть ли у нарезки настоящее видео (без видео заглушку не показываем — награда сразу, 2026-12-11) */
export const hasCut = (id: string) => !!cuts[id]?.src;
export const drives = gameJson.drives as { id: string; title: string; dest: string; radio: string; lines: string[] }[];
/** звук из машины для поездки (scripts/drives.mjs ← content/media/alina/), если есть */
export const driveSound = (id: string): string | undefined => (driveSounds as Record<string, { src: string }>)[id]?.src;
/** Поездка как в GTA: надписи и реплики Алины, когда сбила прохожего или врезалась (game.json → crash) */
export const crash = gameJson.crash as { car: string[]; ped: string[]; alinaCar: string[]; alinaPed: string[]; stat: string };
/** событие → какие папки оно открывает */
export const gameFolders = gameJson.folders as Record<string, string[]>;
/** что нужно пройти до файла «подарок» */
export const finale = gameJson.finale as string[];
