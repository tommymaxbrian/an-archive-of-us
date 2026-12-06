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
	/** позиция и длина текущего трека, сек — обновляется, пока открыт плеер */
	position: 0,
	duration: 0
});

const FADE_MS = 900;
const DUCK_LEVEL = 0.2; // насколько тише музыка во время голосового

let howler: HowlerModule | null = null;
let ctx: AudioContext | null = null;
let music: HowlType | null = null;
let voice: HowlType | null = null;
const sfxCache = new Map<string, HowlType>();

async function loadHowler(): Promise<HowlerModule> {
	if (!howler) howler = await import('howler');
	return howler;
}

let musicGain = 1; // выравнивание громкости текущего трека

function musicVolume() {
	return settings.muted ? 0 : settings.musicVolume * musicGain;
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
	 * Короткий звук по готовому адресу (например, реплика персонажа мультсцены,
	 * адрес уже собран Vite). Громкость — как у звуков интерфейса × gain; молчит, пока звук
	 * не разблокирован касанием или выключен (mute).
	 */
	async clip(url: string, gain = 1) {
		if (!audioState.unlocked || settings.muted) return;
		const { Howl } = await loadHowler();
		let h = sfxCache.get(url);
		if (!h) {
			h = new Howl({ src: [url], preload: true });
			sfxCache.set(url, h);
		}
		h.volume(sfxVolume() * gain);
		h.play();
	},

	/**
	 * Включить фоновую музыку (предыдущий трек плавно затухает).
	 * opts.onend — что делать, когда трек доиграл (например, следующий трек кассеты);
	 * opts.fadeMs — длительность входа/выхода (по умолчанию FADE_MS).
	 */
	async playMusic(track: MusicTrack, opts: { onend?: () => void; fadeMs?: number } = {}) {
		if (typeof window === 'undefined') return;
		await this.unlock();
		const { Howl } = await loadHowler();
		if (audioState.currentTrack?.id === track.id && music) {
			if (!music.playing()) music.play();
			return;
		}
		const fade = opts.fadeMs ?? FADE_MS;
		this.stopMusic(Math.min(fade, FADE_MS / 2));
		const h = new Howl({
			src: [media(track.src)],
			html5: true, // стриминг: длинный трек не загружается целиком в память
			volume: 0,
			// события старого (затухающего) трека не должны менять состояние нового — проверяем music === h
			onplay: () => {
				if (music !== h) return;
				audioState.musicPlaying = true;
				audioState.duration = h.duration();
			},
			onpause: () => {
				if (music === h) audioState.musicPlaying = false;
			},
			onstop: () => {
				if (music === h) audioState.musicPlaying = false;
			},
			onend: () => {
				if (music !== h) return;
				audioState.musicPlaying = false;
				opts.onend?.();
			},
			onloaderror: (_id, err) => console.warn('[audio] не удалось загрузить', track.src, err)
		});
		music = h;
		musicGain = Math.min(1, Math.max(0, track.gain ?? 1));
		audioState.currentTrack = track;
		h.play();
		h.fade(0, musicVolume(), fade);
	},

	pauseMusic() {
		if (!music) return;
		const h = music;
		h.fade(h.volume(), 0, FADE_MS / 2);
		h.once('fade', () => h.pause());
	},

	resumeMusic() {
		if (!music) return;
		music.play();
		music.fade(0, musicVolume(), FADE_MS / 2);
	},

	toggleMusic() {
		if (audioState.musicPlaying) this.pauseMusic();
		else this.resumeMusic();
	},

	/** Остановить музыку; fadeMs — длительность затухания (0 — сразу) */
	stopMusic(fadeMs = FADE_MS / 2) {
		if (!music) return;
		const old = music;
		music = null;
		audioState.musicPlaying = false;
		audioState.currentTrack = null;
		audioState.position = 0;
		if (fadeMs <= 0 || !old.playing()) {
			old.unload();
			return;
		}
		old.fade(old.volume(), 0, fadeMs);
		old.once('fade', () => old.unload()); // освобождаем память
	},

	seek(seconds: number) {
		music?.seek(seconds);
	},

	/** Текущая позиция трека (для полосы прогресса в плеере) */
	tick() {
		if (!music) return;
		const pos = music.seek();
		audioState.position = typeof pos === 'number' ? pos : 0;
		audioState.duration = music.duration();
	},

	/** Голосовое сообщение. Музыка на это время приглушается. */
	async playVoice(src: string) {
		await this.unlock();
		const { Howl } = await loadHowler();
		this.stopVoice();
		music?.fade(music.volume(), musicVolume() * DUCK_LEVEL, 300);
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
		music?.fade(music.volume(), musicVolume(), 500);
	},

	setMuted(muted: boolean) {
		settings.muted = muted;
		saveSettings();
		howler?.Howler.mute(muted);
		music?.volume(musicVolume());
	},

	toggleMute() {
		this.setMuted(!settings.muted);
	},

	setMusicVolume(v: number) {
		settings.musicVolume = Math.min(1, Math.max(0, v));
		saveSettings();
		music?.volume(musicVolume());
	},

	setSfxVolume(v: number) {
		settings.sfxVolume = Math.min(1, Math.max(0, v));
		saveSettings();
	},

	/** Остановить и выгрузить всё (например, при уходе со страницы) */
	disposeAll() {
		this.stopVoice();
		this.stopMusic();
		sfxCache.forEach((h) => h.unload());
		sfxCache.clear();
	}
};
