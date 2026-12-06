/**
 * Простые настройки пользователя (звук, громкость, анимации).
 * Хранятся в localStorage — достаточно для нескольких значений.
 * Это «живое» состояние: компоненты автоматически обновляются при изменении.
 */
import { browser } from '$app/env';

const KEY = 'aaou:settings';

export type MotionPreference = 'system' | 'full' | 'reduced';

interface Settings {
	muted: boolean;
	musicVolume: number; // 0..1
	sfxVolume: number; // 0..1
	motion: MotionPreference;
	/** версия шкалы громкости: 2 — после выравнивания треков (2026-12-06) */
	volScale?: number;
}

const defaults: Settings = {
	muted: false,
	musicVolume: 0.5, // громкие треки приглушаются выравниванием, поэтому 50% звучит как прежние ~20%
	sfxVolume: 0.7,
	motion: 'system'
};

function load(): Settings {
	if (!browser) return { ...defaults };
	try {
		const raw = localStorage.getItem(KEY);
		if (!raw) return { ...defaults, volScale: 2 };
		const s = { ...defaults, ...JSON.parse(raw) } as Settings;
		// старая шкала громкости (до выравнивания треков) — начинаем с новой громкости по умолчанию
		if (s.volScale !== 2) Object.assign(s, { musicVolume: defaults.musicVolume, volScale: 2 });
		return s;
	} catch {
		return { ...defaults };
	}
}

export const settings = $state<Settings>(load());

export function saveSettings() {
	if (!browser) return;
	try {
		localStorage.setItem(KEY, JSON.stringify(settings));
	} catch {
		/* хранилище недоступно — настройки просто не запомнятся */
	}
}

/** Перечитать настройки (вызывается один раз при запуске в браузере) */
export function hydrateSettings() {
	Object.assign(settings, load());
}

/** Итоговое решение: нужно ли сокращать анимации прямо сейчас */
export function prefersReducedMotion(): boolean {
	if (settings.motion === 'reduced') return true;
	if (settings.motion === 'full') return false;
	return browser && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
