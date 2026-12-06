/**
 * КАССЕТЫ РАДИО: какие есть, какая вставлена, какой трек играет.
 * Список кассет собирает scripts/tapes.mjs из папок content/radio/playlist/ (код не трогать).
 * Звук — только через центральную систему #lib/audio (одна музыка за раз, общие громкость и mute).
 * Состояние живёт в модуле, а не в компоненте — поэтому музыка не прерывается при смене экранов.
 * Вставленная кассета и номер трека запоминаются (localStorage), но сами не играют до нажатия.
 */
import { browser } from '$app/env';
import { audio, audioState } from '#lib/audio/audio.svelte.ts';
import manifest from './tapes.generated.json';

export interface TapeTrack {
	title: string;
	src: string;
	/** множитель громкости 0..1 (выравнивание, считает scripts/tapes.mjs) */
	gain?: number;
	lufs?: number;
}
export interface Tape {
	id: string;
	name: string;
	tracks: TapeTrack[];
}

/** Все кассеты, по алфавиту (как в папке) */
export const tapes: Tape[] = (manifest.tapes as Tape[])
	.filter((t) => t.tracks.length)
	.sort((a, b) => a.name.localeCompare(b.name, 'ru', { numeric: true }));

const KEY = 'aaou:tapes:v1';
const SWITCH_FADE = 140; // смена трека — коротко, без провалов и скачков громкости

export const deck = $state({
	/** вставленная кассета (id) или null */
	tapeId: null as string | null,
	/** номер трека внутри кассеты */
	index: 0,
	/** идёт анимация вставки/выброса — кнопки ждут */
	busy: false
});

export function currentTape(): Tape | null {
	return tapes.find((t) => t.id === deck.tapeId) ?? null;
}

export function currentTrack(): TapeTrack | null {
	return currentTape()?.tracks[deck.index] ?? null;
}

/** Играет ли сейчас трек именно с этой кассеты */
export function isPlaying(): boolean {
	return audioState.musicPlaying && !!audioState.currentTrack?.id.startsWith(`tape:${deck.tapeId}#`);
}

function save() {
	if (!browser) return;
	try {
		localStorage.setItem(KEY, JSON.stringify({ tapeId: deck.tapeId, index: deck.index }));
	} catch {
		/* не запомнится — не страшно */
	}
}

/** Восстановить вставленную кассету после перезагрузки (без звука) */
export function loadDeck() {
	if (!browser) return;
	try {
		const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
		const t = tapes.find((x) => x.id === s?.tapeId);
		if (t) {
			deck.tapeId = t.id;
			deck.index = Math.min(Math.max(0, s.index | 0), t.tracks.length - 1);
		}
	} catch {
		/* ничего не было */
	}
}

/** Сыграть трек номер i текущей кассеты (по кругу) */
export function playTrack(i: number, fadeMs = SWITCH_FADE) {
	const t = currentTape();
	if (!t) return;
	const n = t.tracks.length;
	deck.index = ((i % n) + n) % n;
	save();
	const tr = t.tracks[deck.index];
	void audio.playMusic({ id: `tape:${t.id}#${deck.index}`, src: tr.src, title: tr.title, gain: tr.gain }, { onend: next, fadeMs });
}

export function next() {
	playTrack(deck.index + 1);
}

/** Назад: если трек играет дольше 3 с — к его началу, иначе — предыдущий трек */
export function prev() {
	if (isPlaying() && audioState.position > 3) {
		audio.seek(0);
		audioState.position = 0;
		return;
	}
	playTrack(deck.index - 1);
}

/** Play/pause для вставленной кассеты */
export function toggle() {
	if (!deck.tapeId) return;
	if (isPlaying()) audio.pauseMusic();
	else if (audioState.currentTrack?.id === `tape:${deck.tapeId}#${deck.index}`) audio.resumeMusic();
	else playTrack(deck.index, 400);
}

/** Кассета вставлена (после анимации) */
export function setTape(id: string | null) {
	deck.tapeId = id;
	deck.index = 0;
	save();
}

/** Остановить музыку кассеты (перед выбросом) */
export function stopTape() {
	if (audioState.currentTrack?.id.startsWith('tape:')) audio.stopMusic(SWITCH_FADE);
}
