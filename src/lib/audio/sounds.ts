/**
 * РЕЕСТР ЗВУКОВ ИНТЕРФЕЙСА.
 * У каждого звука есть id. В компонентах пишем: audio.sfx('open').
 *
 * Пока своих файлов нет, звуки синтезируются прямо в браузере (synth) —
 * они тихие и «бумажные». Чтобы заменить на свой файл:
 *   1) положите файл в static/sounds/ (например, open.mp3)
 *   2) впишите src: 'sounds/open.mp3' — файл будет использоваться вместо синтеза.
 */
export interface SynthPreset {
	/** Тип волны */
	wave: OscillatorType;
	/** Частота в начале и в конце, Гц */
	from: number;
	to: number;
	/** Длительность, сек */
	length: number;
	/** Громкость 0..1 */
	gain: number;
	/** Добавить шум (шорох бумаги) */
	noise?: number;
}

export interface SoundDef {
	src?: string;
	volume?: number;
	synth?: SynthPreset;
}

export const sounds = {
	click: { synth: { wave: 'triangle', from: 880, to: 620, length: 0.05, gain: 0.08 } },
	hover: { synth: { wave: 'sine', from: 1200, to: 1100, length: 0.03, gain: 0.025 } },
	open: { synth: { wave: 'triangle', from: 420, to: 760, length: 0.14, gain: 0.07, noise: 0.03 } },
	close: { synth: { wave: 'triangle', from: 700, to: 360, length: 0.12, gain: 0.06, noise: 0.03 } },
	paper: { synth: { wave: 'sine', from: 200, to: 120, length: 0.18, gain: 0.0, noise: 0.08 } },
	discover: { synth: { wave: 'sine', from: 523, to: 1046, length: 0.6, gain: 0.08 } },
	collect: { synth: { wave: 'triangle', from: 660, to: 990, length: 0.25, gain: 0.07 } },
	// радио: короткие 8-битные щелчки кассеты (квадратная волна)
	tapeIn: { synth: { wave: 'square', from: 220, to: 110, length: 0.07, gain: 0.05 } },
	tapeOut: { synth: { wave: 'square', from: 330, to: 660, length: 0.06, gain: 0.04 } },
	transition: { synth: { wave: 'sine', from: 160, to: 90, length: 0.5, gain: 0.04, noise: 0.02 } },
	// игра DIA NOCHE: глоток, звон стекла, крик, винил, разбитое, зажигалка, монетка, отказ, шаг, достижение
	gulp: { synth: { wave: 'sine', from: 180, to: 70, length: 0.28, gain: 0.12, noise: 0.02 } },
	clink: { synth: { wave: 'sine', from: 2400, to: 2200, length: 0.22, gain: 0.05 } },
	shout: { synth: { wave: 'sawtooth', from: 320, to: 180, length: 0.7, gain: 0.07, noise: 0.03 } },
	scratch: { synth: { wave: 'sawtooth', from: 90, to: 600, length: 0.25, gain: 0.03, noise: 0.05 } },
	crash: { synth: { wave: 'square', from: 900, to: 120, length: 0.5, gain: 0.04, noise: 0.18 } },
	lighter: { synth: { wave: 'square', from: 1400, to: 900, length: 0.05, gain: 0.03, noise: 0.06 } },
	coin: { synth: { wave: 'square', from: 990, to: 1320, length: 0.12, gain: 0.04 } },
	deny: { synth: { wave: 'square', from: 220, to: 160, length: 0.18, gain: 0.05 } },
	step: { synth: { wave: 'sine', from: 90, to: 50, length: 0.06, gain: 0.0, noise: 0.02 } },
	fanfare: { synth: { wave: 'square', from: 523, to: 1568, length: 0.9, gain: 0.07 } },
	// игра THE MIND MAZE: «голоса» текста (у каждого свой), дверь, искры Локи, туман, подарок, разблокировка
	mmHero: { synth: { wave: 'triangle', from: 620, to: 600, length: 0.045, gain: 0.07 } },
	mmLoki: { synth: { wave: 'square', from: 210, to: 196, length: 0.05, gain: 0.04 } },
	mmText: { synth: { wave: 'square', from: 420, to: 420, length: 0.03, gain: 0.025 } },
	mmThink: { synth: { wave: 'sine', from: 340, to: 330, length: 0.05, gain: 0.03 } },
	mmDoor: { synth: { wave: 'sawtooth', from: 55, to: 220, length: 1.6, gain: 0.08, noise: 0.06 } },
	mmShine: { synth: { wave: 'sine', from: 880, to: 1760, length: 0.9, gain: 0.07 } },
	mmSpark: { synth: { wave: 'triangle', from: 1320, to: 2640, length: 0.35, gain: 0.05 } },
	mmStatic: { synth: { wave: 'sawtooth', from: 70, to: 40, length: 0.5, gain: 0.03, noise: 0.07 } },
	mmGift: { synth: { wave: 'square', from: 660, to: 1320, length: 0.3, gain: 0.05 } },
	mmUnlock: { synth: { wave: 'square', from: 392, to: 1568, length: 1.1, gain: 0.07 } },
	mmBump: { synth: { wave: 'sine', from: 120, to: 80, length: 0.05, gain: 0.03 } },
	// прыжок и приземление
	mmJump: { synth: { wave: 'triangle', from: 330, to: 660, length: 0.14, gain: 0.05 } },
	mmLand: { synth: { wave: 'sine', from: 140, to: 70, length: 0.08, gain: 0.05, noise: 0.03 } }
} satisfies Record<string, SoundDef>;

export type SoundId = keyof typeof sounds;
