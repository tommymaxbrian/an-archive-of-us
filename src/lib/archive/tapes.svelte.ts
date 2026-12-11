/**
 * КАССЕТЫ РАДИО: какие есть, какая вставлена, какой трек играет.
 * Список кассет собирает scripts/tapes.mjs из папок content/radio/playlist/ (код не трогать).
 * Звук — только через центральную систему #lib/audio (одна музыка за раз, общие громкость и mute).
 * Состояние живёт в модуле, а не в компоненте — поэтому музыка не прерывается при смене экранов.
 * Вставленная кассета и номер трека запоминаются (localStorage), но сами не играют до нажатия.
 */
import { untrack } from 'svelte';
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
	busy: false,
	/** она включила музыку и не выключала: радио играет фоном везде, затихает на видео и мини-играх и возвращается */
	on: false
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
		localStorage.setItem(KEY, JSON.stringify({ tapeId: deck.tapeId, index: deck.index, on: deck.on }));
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
			deck.on = !!s.on;
		}
	} catch {
		/* ничего не было */
	}
}

/** когда последний раз запускали трек: пока он грузится, фоновое радио не запускает его второй раз */
let startedAt = 0;
const recheck = $state({ n: 0 });

/** Сыграть трек номер i текущей кассеты (по кругу) */
export function playTrack(i: number, fadeMs = SWITCH_FADE) {
	const t = currentTape();
	if (!t) return;
	startedAt = Date.now();
	const n = t.tracks.length;
	deck.index = ((i % n) + n) % n;
	deck.on = true;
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
	if (isPlaying()) {
		audio.pauseMusic();
		deck.on = false; // сама выключила — фоном больше не включаем
		save();
	} else if (audioState.currentTrack?.id === `tape:${deck.tapeId}#${deck.index}`) {
		audio.resumeMusic();
		deck.on = true;
		save();
	} else playTrack(deck.index, 400);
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
	deck.on = false;
	save();
}

/**
 * ФОНОВОЕ РАДИО (просьба автора 2026-12-11): включённая кассета играет всегда, на любом экране,
 * кроме мини-игр и видео. Когда в архиве звучит что-то своё (loud() — экран; audioState.hush — видео со звуком,
 * игра, балкон), музыка плавно затухает на паузу, потом так же плавно возвращается с того же места.
 * Если её место заняла другая музыка (пруд, игра) — после неё кассета начинается снова, тоже с фейдом.
 * Вызывать в onMount (ArchiveApp). Возвращает уборку.
 */
export function radioDirector(loud: () => boolean): () => void {
	// любое видео/аудио на странице со звуком (видео папки, «начало», нарезки) — тоже «звучит своё»
	const media = () => {
		const on = [...document.querySelectorAll('video, audio')].some((m) => {
			const v = m as HTMLMediaElement;
			return !v.paused && !v.ended && !v.muted && v.volume > 0;
		});
		audio.hush('media', on);
	};
	const evs = ['play', 'playing', 'pause', 'ended', 'volumechange', 'emptied'];
	evs.forEach((e) => document.addEventListener(e, media, true));
	const stop = $effect.root(() => {
		$effect(() => {
			void recheck.n;
			const quiet = loud() || audioState.hush.length > 0;
			const tr = audioState.currentTrack;
			const playing = audioState.musicPlaying;
			const want = deck.on && !!deck.tapeId && audioState.unlocked && !deck.busy;
			untrack(() => {
				const tape = !!tr?.id.startsWith('tape:');
				if (quiet) {
					if (tape && playing) audio.pauseMusic(1500);
					return;
				}
				if (!want || document.hidden) return;
				// трек только что запущен и ещё грузится — не трогаем (иначе он начнётся заново); проверим чуть позже
				const wait = 3000 - (Date.now() - startedAt);
				if (wait > 0) {
					setTimeout(() => recheck.n++, wait + 50);
					return;
				}
				if (tape && !playing) audio.resumeMusic(2500);
				else if (!tr) playTrack(deck.index, 2500);
			});
		});
	});
	return () => {
		stop();
		evs.forEach((e) => document.removeEventListener(e, media, true));
		audio.hush('media', false);
	};
}
