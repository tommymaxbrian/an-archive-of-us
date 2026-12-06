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
}

const defaults: Settings = {
	muted: false,
	musicVolume: 0.22, // осторожная громкость по умолчанию (~20%)
	sfxVolume: 0.7,
	motion: 'system'
};

function load(): Settings {
	if (!browser) return { ...defaults };
	try {
		const raw = localStorage.getItem(KEY);
		return raw ? { ...defaults, ...JSON.parse(raw) } : { ...defaults };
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
