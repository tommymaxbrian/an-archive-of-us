/**
 * ЦЕНТРАЛЬНАЯ ЗВУКОВАЯ СИСТЕМА.
 * Весь звук сайта проходит через этот модуль — компоненты не создают
 * свои плееры. Это даёт единые mute/громкость, плавные fade и отсутствие утечек.
 *
 * Использование:
 *   import { audio } from '#lib/audio/audio.svelte.ts';
 *   audio.sfx('open');                         // звук интерфейса
 *   audio.playMusic({ id, src });              // фоновая музыка (с плавным входом)
 *   audio.playVoice('media/voice/hi.mp3');     // голосовое (музыка приглушается)
 *
 * Браузеры запрещают звук до первого нажатия пользователя. Поэтому звук
 * «разблокируется» при первом клике/касании/нажатии клавиши (см. unlock()).
 */
import type { Howl as HowlType } from 'howler';
import { settings, saveSettings } from '#lib/storage/settings.svelte.ts';
import { media } from '#lib/utils/media.ts';
import { sounds, type SoundId, type SynthPreset } from './sounds';

type HowlerModule = typeof import('howler');

export interface MusicTrack {
	id: string;
	src: string;
	title?: string;
	artist?: string;
	/** множитель громкости трека 0..1 — выравнивание громкости (см. scripts/loudness.mjs) */
	gain?: number;
}

/** Состояние для интерфейса (плеер, кнопка звука) */
export const audioState = $state({
	unlocked: false,
	musicPlaying: false,
	currentTrack: null as MusicTrack | null,
	voicePlaying: false,
	/** кто сейчас звучит сам (видео со звуком, мини-игра): фоновое радио на это время затихает */
	hush: [] as string[],
	/** позиция и длина текущего трека, сек — обновляется, пока открыт плеер */
	position: 0,
	duration: 0
});

const FADE_MS = 900;
const DUCK_LEVEL = 0.2; // насколько тише музыка во время голосового

let howler: HowlerModule | null = null;
let ctx: AudioContext | null = null;
let music: HowlType | null = null;
/** номер звучащего экземпляра трека в music (при склейке петли звучат два) */
let musicId: number | null = null;
/** музыка на паузе (меню паузы, свёрнутая вкладка): громкость и приглушение её не будят */
let musicPaused = false;
/** отменяет отложенную паузу, если успели нажать «продолжить» */
let pauseToken = 0;
let voice: HowlType | null = null;
const sfxCache = new Map<string, HowlType>();

async function loadHowler(): Promise<HowlerModule> {
	if (!howler) howler = await import('howler');
	return howler;
}

let musicGain = 1; // выравнивание громкости текущего трека
let musicDuck = 1; // временное приглушение музыки игрой (0..1), например «туман» в THE MIND MAZE

function musicVolume() {
	return settings.muted ? 0 : settings.musicVolume * musicGain * musicDuck;
}
/** Плавно применить громкость к звучащему треку (меню, приглушение) — без остановки и перезапуска */
function applyVolume(ms = 0) {
	if (!music || musicId === null || musicPaused) return;
	const now = Number(music.volume(musicId));
	if (ms > 0) music.fade(now, musicVolume(), ms, musicId);
	else music.volume(musicVolume(), musicId);
}
function sfxVolume() {
	return settings.muted ? 0 : settings.sfxVolume;
}

/** Синтез простого звука через Web Audio API (когда нет файла) */
function synth(p: SynthPreset, volume: number) {
	if (!ctx) return;
	const t = ctx.currentTime;
	const out = ctx.createGain();
	out.gain.setValueAtTime(0.0001, t);
	out.gain.exponentialRampToValueAtTime(Math.max(p.gain * volume, 0.0001), t + 0.01);
	out.gain.exponentialRampToValueAtTime(0.0001, t + p.length);
	out.connect(ctx.destination);

	if (p.gain > 0) {
		const osc = ctx.createOscillator();
		osc.type = p.wave;
		osc.frequency.setValueAtTime(p.from, t);
		osc.frequency.exponentialRampToValueAtTime(Math.max(p.to, 1), t + p.length);
		osc.connect(out);
		osc.start(t);
		osc.stop(t + p.length + 0.02);
	}

	if (p.noise) {
		const len = Math.floor(ctx.sampleRate * p.length);
		const buf = ctx.createBuffer(1, len, ctx.sampleRate);
		const data = buf.getChannelData(0);
		for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
		const src = ctx.createBufferSource();
		src.buffer = buf;
		const ng = ctx.createGain();
		ng.gain.value = p.noise * volume;
		src.connect(ng).connect(ctx.destination);
		src.start(t);
	}
}

/* ---------- фон бара (синтез, без файлов) ---------- */

interface Ambience {
	gain: GainNode;
	filter: BiquadFilterNode;
	timer: ReturnType<typeof setInterval>;
	noise: AudioBufferSourceNode;
}
let amb: Ambience | null = null;

function startAmbience(c: AudioContext): Ambience {
	const gain = c.createGain();
	gain.gain.value = 0;
	const filter = c.createBiquadFilter();
	filter.type = 'lowpass';
	filter.frequency.value = 2400;
	filter.connect(gain).connect(c.destination);
	// гул голосов: шум через полосовой фильтр, громкость медленно «дышит»
	const len = c.sampleRate * 2;
	const buf = c.createBuffer(1, len, c.sampleRate);
	const d = buf.getChannelData(0);
	for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
	const noise = c.createBufferSource();
	noise.buffer = buf;
	noise.loop = true;
	const bp = c.createBiquadFilter();
	bp.type = 'bandpass';
	bp.frequency.value = 520;
	bp.Q.value = 0.8;
	const crowd = c.createGain();
	crowd.gain.value = 0.035;
	noise.connect(bp).connect(crowd).connect(filter);
	noise.start();
	// бит 118 BPM: бочка, бас по кругу, хэт; планируем на полсекунды вперёд
	const beat = 60 / 118;
	const bass = [55, 55, 65.4, 49];
	let next = c.currentTime + 0.1;
	let n = 0;
	const hit = (t: number, f0: number, f1: number, len: number, g: number, type: OscillatorType) => {
		const o = c.createOscillator();
		const e = c.createGain();
		o.type = type;
		o.frequency.setValueAtTime(f0, t);
		o.frequency.exponentialRampToValueAtTime(f1, t + len);
		e.gain.setValueAtTime(g, t);
		e.gain.exponentialRampToValueAtTime(0.0001, t + len);
		o.connect(e).connect(filter);
		o.start(t);
		o.stop(t + len + 0.02);
	};
	const timer = setInterval(() => {
		while (next < c.currentTime + 0.5) {
			hit(next, 120, 42, 0.22, 0.5, 'sine');
			hit(next + beat / 2, bass[Math.floor(n / 4) % 4], bass[Math.floor(n / 4) % 4], beat / 2.2, 0.12, 'triangle');
			hit(next + beat / 2, 7000, 6000, 0.03, 0.025, 'square');
			crowd.gain.setTargetAtTime(0.025 + Math.random() * 0.03, next, 1.5);
			next += beat;
			n++;
		}
	}, 120);
	return { gain, filter, timer, noise };
}

function stopAmbience() {
	if (!amb || !ctx) return;
	const a = amb;
	amb = null;
	clearInterval(a.timer);
	a.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
	setTimeout(() => {
		try {
			a.noise.stop();
			a.gain.disconnect();
		} catch {
			/* уже остановлено */
		}
	}, 900);
}

export const audio = {
	/** Вызывается при первом действии пользователя. Безопасно вызывать много раз. */
	async unlock() {
		if (audioState.unlocked || typeof window === 'undefined') return;
		audioState.unlocked = true;
		try {
			const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
			ctx = new Ctx();
			if (ctx.state === 'suspended') await ctx.resume();
		} catch {
			ctx = null;
		}
	},

	/** Короткий звук интерфейса */
	async sfx(id: SoundId) {
		if (!audioState.unlocked || settings.muted) return;
		const def = sounds[id] as { src?: string; volume?: number; synth?: SynthPreset };
		const vol = sfxVolume() * (def.volume ?? 1);
		if (def.src) {
			const { Howl } = await loadHowler();
			let h = sfxCache.get(id);
			if (!h) {
				h = new Howl({ src: [media(def.src)], preload: true });
				sfxCache.set(id, h);
			}
			h.volume(vol);
			h.play();
		} else if (def.synth) {
			synth(def.synth, settings.muted ? 0 : settings.sfxVolume);
		}
	},

	/**
	 * Включить фоновую музыку (предыдущий трек плавно затухает).
	 * opts.onend — что делать, когда трек доиграл (например, следующий трек кассеты);
	 * opts.fadeMs — длительность входа/выхода (по умолчанию FADE_MS);
	 * opts.loop — по окончании начать трек заново с мягким входом (музыка актов игры).
	 */
	async playMusic(track: MusicTrack, opts: { onend?: () => void; fadeMs?: number; loop?: boolean } = {}) {
		if (typeof window === 'undefined') return;
		await this.unlock();
		const { Howl } = await loadHowler();
		if (audioState.currentTrack?.id === track.id && music) {
			// тот же трек уже выбран: не перезапускать — только продолжить, если стоял на паузе
			this.resumeMusic();
			return;
		}
		const fade = opts.fadeMs ?? FADE_MS;
		this.stopMusic(Math.min(fade, FADE_MS / 2));
		const XF = 3; // секунды перекрёстной склейки конца и начала трека (opts.loop)
		const h: HowlType = new Howl({
			src: [media(track.src)],
			// кассеты — стриминг (длинные треки не грузятся целиком); музыка по кругу (opts.loop) — Web Audio:
			// трек целиком в памяти, точная позиция и склейка конца с началом без подгрузки и обрывов
			html5: !opts.loop,
			volume: 0,
			// события старого (затухающего) трека не должны менять состояние нового — проверяем music === h
			// и номер звука: внутри одного трека при склейке звучат два экземпляра
			onplay: (id) => {
				if (music !== h || id !== musicId) return;
				audioState.musicPlaying = true;
				audioState.duration = h.duration();
			},
			onpause: (id) => {
				if (music === h && id === musicId) audioState.musicPlaying = false;
			},
			onend: (id) => {
				if (music !== h || id !== musicId) return;
				if (opts.loop) {
					// запасной путь (склейка не успела): тот же трек сначала, с мягким входом
					const n = h.play();
					musicId = n;
					h.volume(0, n);
					h.fade(0, musicVolume(), 1200, n);
					return;
				}
				audioState.musicPlaying = false;
				opts.onend?.();
			},
			onloaderror: (_id, err) => console.warn('[audio] не удалось загрузить', track.src, err)
		});
		music = h;
		musicPaused = false;
		musicGain = Math.min(1, Math.max(0, track.gain ?? 1));
		audioState.currentTrack = track;
		const id = h.play();
		musicId = id;
		h.volume(0, id);
		h.fade(0, musicVolume(), fade, id);
		if (opts.loop) {
			// Зацикливание без шва: за XF секунд до конца тот же трек запускается ещё раз с начала (в том же плеере,
			// без загрузки заново), громкости перекрёстно сводятся, старый экземпляр останавливается.
			// Разные треки по-прежнему не накладываются (stopMusic выше).
			let silent = 0; // сколько проверок подряд трек молчит без паузы
			const tick = setInterval(() => {
				if (music !== h) return clearInterval(tick);
				const cur = musicId;
				if (cur === null || musicPaused) return; // пауза — ждём
				if (!h.playing(cur)) {
					// страховка: трек доиграл, а склейка и запасной путь не сработали (например, вкладка была свёрнута) —
					// через ~3 с тишины запускаем его сначала с мягким входом
					if (h.state() === 'loaded' && ++silent > 15) {
						silent = 0;
						h.stop(cur);
						const n = h.play();
						musicId = n;
						h.volume(0, n);
						h.fade(0, musicVolume(), 1500, n);
					}
					return;
				}
				silent = 0;
				const dur = h.duration(cur);
				const pos = Number(h.seek(cur)) || 0;
				if (!dur || dur - pos > XF) return;
				const next = h.play();
				musicId = next;
				h.volume(0, next);
				h.fade(0, musicVolume(), XF * 1000, next);
				h.fade(Number(h.volume(cur)), 0, XF * 1000, cur);
				setTimeout(() => h.stop(cur), XF * 1000 + 150);
			}, 200);
		}
	},

	/** Пауза: плавно тише и стоп на месте (позиция сохраняется — продолжение с того же момента) */
	pauseMusic(ms = FADE_MS / 2) {
		const h = music;
		const id = musicId;
		if (!h || id === null || musicPaused) return;
		musicPaused = true;
		audioState.musicPlaying = false;
		const token = ++pauseToken;
		h.fade(Number(h.volume(id)), 0, ms, id);
		// по таймеру, а не по событию «fade»: смена громкости или приглушение посреди затухания не должны отменять паузу
		setTimeout(() => {
			if (token === pauseToken && music === h && musicPaused) h.pause(); // все экземпляры трека (и склейку)
		}, ms + 30);
	},

	/** Продолжить с места паузы: тот же звук, без нового экземпляра и без перемотки в начало; ms — плавный вход */
	resumeMusic(ms = FADE_MS / 2) {
		const h = music;
		const id = musicId;
		if (!h || id === null) return;
		pauseToken++; // отменяет ещё не сработавшую паузу
		musicPaused = false;
		if (!h.playing(id)) h.play(id); // play(id) у стоящего на паузе звука продолжает его с той же позиции
		h.fade(Number(h.volume(id)), musicVolume(), ms, id);
		audioState.musicPlaying = true;
	},

	/** Отметить, что звучит что-то своё (key — кто: видео со звуком, мини-игра) или что перестало.
	 *  Фоновое радио на это время плавно уходит в тишину и потом возвращается (#lib/archive/tapes.svelte.ts) */
	hush(key: string, on: boolean) {
		const i = audioState.hush.indexOf(key);
		if (on && i < 0) audioState.hush.push(key);
		else if (!on && i >= 0) audioState.hush.splice(i, 1);
	},

	toggleMusic() {
		if (audioState.musicPlaying) this.pauseMusic();
		else this.resumeMusic();
	},

	/** Остановить музыку; fadeMs — длительность затухания (0 — сразу) */
	stopMusic(fadeMs = FADE_MS / 2) {
		if (!music) return;
		const old = music;
		const id = musicId;
		music = null;
		musicId = null;
		musicPaused = false;
		pauseToken++;
		audioState.musicPlaying = false;
		audioState.currentTrack = null;
		audioState.position = 0;
		if (fadeMs <= 0 || id === null || !old.playing()) {
			old.unload();
			return;
		}
		old.fade(Number(old.volume(id)), 0, fadeMs); // все звуки трека (вместе со склейкой)
		setTimeout(() => old.unload(), fadeMs + 80); // освобождаем память
	},

	/** Временно приглушить музыку (1 — как обычно, 0.3 — глухо); ms — за сколько перейти */
	duck(level: number, ms = 400) {
		const k = Math.min(1, Math.max(0, level));
		if (Math.abs(k - musicDuck) < 0.01) return;
		musicDuck = k;
		applyVolume(ms);
	},

	seek(seconds: number) {
		if (music && musicId !== null) music.seek(seconds, musicId);
	},

	/** Текущая позиция трека (для полосы прогресса в плеере) */
	tick() {
		if (!music || musicId === null) return;
		try {
			const pos = music.seek(musicId);
			audioState.position = typeof pos === 'number' ? pos : 0;
			audioState.duration = music.duration(musicId);
		} catch {
			/* звук ещё грузится или уже выгружен (смена трека, пауза фонового радио) — обновим в следующий раз */
		}
	},

	/** Голосовое сообщение. Музыка на это время приглушается. */
	async playVoice(src: string) {
		await this.unlock();
		const { Howl } = await loadHowler();
		this.stopVoice();
		if (music && musicId !== null && !musicPaused) music.fade(Number(music.volume(musicId)), musicVolume() * DUCK_LEVEL, 300, musicId);
		const h = new Howl({
			src: [media(src)],
			html5: true,
			volume: settings.muted ? 0 : 1,
			onplay: () => (audioState.voicePlaying = true),
			onend: () => this.stopVoice()
		});
		voice = h;
		h.play();
	},

	stopVoice() {
		if (voice) {
			voice.unload();
			voice = null;
		}
		audioState.voicePlaying = false;
		applyVolume(500);
	},

	setMuted(muted: boolean) {
		settings.muted = muted;
		saveSettings();
		howler?.Howler.mute(muted);
		applyVolume();
	},

	toggleMute() {
		this.setMuted(!settings.muted);
	},

	setMusicVolume(v: number) {
		settings.musicVolume = Math.min(1, Math.max(0, v));
		saveSettings();
		applyVolume(120); // плавно, без щелчка; трек не останавливается и не перезапускается
	},

	setSfxVolume(v: number) {
		settings.sfxVolume = Math.min(1, Math.max(0, v));
		saveSettings();
	},

	/**
	 * Фон бара (игра DIA NOCHE): синтезированный приглушённый бит + гул голосов, без файлов.
	 * muffle 0..1 — насколько глухо (на улице музыка из-за стены); громкость — от «музыки» и mute.
	 */
	ambience(on: boolean, muffle = 0) {
		if (!on) return stopAmbience();
		if (!ctx || !audioState.unlocked) return;
		if (!amb) amb = startAmbience(ctx);
		const vol = settings.muted ? 0 : settings.musicVolume * 0.55;
		amb.gain.gain.setTargetAtTime(vol, ctx.currentTime, 0.3);
		amb.filter.frequency.setTargetAtTime(2400 - muffle * 1900, ctx.currentTime, 0.4);
	},

	/** Остановить и выгрузить всё (например, при уходе со страницы) */
	disposeAll() {
		stopAmbience();
		this.stopVoice();
		this.stopMusic();
		sfxCache.forEach((h) => h.unload());
		sfxCache.clear();
	}
};
