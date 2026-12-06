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
	transition: { synth: { wave: 'sine', from: 160, to: 90, length: 0.5, gain: 0.04, noise: 0.02 } }
} satisfies Record<string, SoundDef>;

export type SoundId = keyof typeof sounds;
