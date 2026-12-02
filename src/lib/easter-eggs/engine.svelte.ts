/**
 * ДВИЖОК ПАСХАЛОК — единственное место, где проверяются условия секретов.
 * Компоненты только сообщают о событиях («на объект X нажали»),
 * а решение «найдена ли пасхалка» принимает движок по content/easter-eggs/eggs.json.
 *
 *   import { eggs } from '#lib/easter-eggs/engine.svelte.ts';
 *   eggs.click('home-logo');           // сообщить о нажатии
 *   eggs.submitCode('safe', '1402');   // проверить код
 *   eggs.trigger('my-egg');            // открыть вручную (для type: manual)
 *   eggs.isFound('konami');            // проверить статус
 */
import { goto } from '$app/navigation';
import { link } from '#lib/utils/links.ts';
import data from '#content/easter-eggs/eggs.json';
import { dbGet, dbSet } from '#lib/storage/db.ts';
import { audio } from '#lib/audio/audio.svelte.ts';
import { sounds, type SoundId } from '#lib/audio/sounds.ts';
import type { EasterEgg, EggProgress } from './types';

const DB_KEY = 'easter-eggs';
const KEY_BUFFER = 32;

export const allEggs = data.eggs as EasterEgg[];

export const progress = $state<EggProgress>({ found: {}, items: [], unlockedChapters: [] });

export interface Toast {
	key: number;
	title: string;
	text: string;
}
export const toasts = $state<Toast[]>([]);

let ready = false;
let keyBuffer: string[] = [];
let typed = '';
const clickLog = new Map<string, number[]>();
let toastKey = 0;

function persist() {
	void dbSet(DB_KEY, progress);
}

function showToast(title: string, text: string) {
	const t = { key: ++toastKey, title, text };
	toasts.push(t);
	setTimeout(() => {
		const i = toasts.findIndex((x) => x.key === t.key);
		if (i >= 0) toasts.splice(i, 1);
	}, 5200);
}

function playRewardSound(name?: string) {
	if (name && name in sounds) audio.sfx(name as SoundId);
}

function award(egg: EasterEgg) {
	if (progress.found[egg.id] && !egg.repeatable) return;
	progress.found[egg.id] = Date.now();
	const r = egg.reward;

	switch (r.type) {
		case 'message':
			showToast(egg.title, r.text);
			break;
		case 'collectible':
			if (!progress.items.includes(r.item)) progress.items.push(r.item);
			showToast(egg.title, r.text ?? `Collected: ${r.item}`);
			break;
		case 'unlock-chapter':
			if (!progress.unlockedChapters.includes(r.chapter)) progress.unlockedChapters.push(r.chapter);
			showToast(egg.title, r.text ?? 'A new chapter has opened.');
			break;
		case 'secret-page':
			showToast(egg.title, r.text ?? 'A hidden door opens…');
			setTimeout(() => goto(link(r.path)), 900);
			break;
		case 'achievement':
			showToast(egg.title, r.text ?? 'Achievement unlocked.');
			break;
	}
	playRewardSound(r.sound);
	persist();
	checkCollectAll();
}

function checkCollectAll() {
	for (const egg of allEggs) {
		if (egg.trigger.type !== 'collect-all' || progress.found[egg.id]) continue;
		if (egg.trigger.eggs.every((id) => progress.found[id])) award(egg);
	}
}

function isTypingTarget(el: EventTarget | null): boolean {
	return el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

function onKey(e: KeyboardEvent) {
	if (isTypingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;

	keyBuffer = [...keyBuffer, e.key].slice(-KEY_BUFFER);
	if (e.key.length === 1) typed = (typed + e.key.toLowerCase()).slice(-KEY_BUFFER);

	for (const egg of allEggs) {
		const t = egg.trigger;
		if (t.type === 'word' && typed.endsWith(t.word.toLowerCase())) {
			award(egg);
			typed = '';
		} else if (t.type === 'key-combo' && keyBuffer.length >= t.keys.length) {
			const tail = keyBuffer.slice(-t.keys.length);
			if (tail.every((k, i) => k.toLowerCase() === t.keys[i].toLowerCase())) {
				award(egg);
				keyBuffer = [];
			}
		}
	}
}

export const eggs = {
	/** Запуск движка. Возвращает функцию отключения. Вызывается в +layout.svelte. */
	init(): () => void {
		if (!ready) {
			ready = true;
			dbGet<EggProgress>(DB_KEY).then((saved: EggProgress | undefined) => {
				if (!saved) return;
				Object.assign(progress.found, saved.found ?? {});
				for (const i of saved.items ?? []) if (!progress.items.includes(i)) progress.items.push(i);
				for (const c of saved.unlockedChapters ?? [])
					if (!progress.unlockedChapters.includes(c)) progress.unlockedChapters.push(c);
			});
		}
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	},

	/** Сообщить, что на объект с именем target нажали */
	click(target: string) {
		const now = Date.now();
		for (const egg of allEggs) {
			const t = egg.trigger;
			if (t.type === 'hidden-object' && t.target === target) award(egg);
			if (t.type === 'click-sequence' && t.target === target) {
				const within = t.withinMs ?? 3000;
				const log = (clickLog.get(target) ?? []).filter((ts) => now - ts < within);
				log.push(now);
				clickLog.set(target, log);
				if (log.length >= t.count) {
					clickLog.set(target, []);
					award(egg);
				}
			}
		}
	},

	/** Проверить код кодового замка. Возвращает true, если код верный. */
	submitCode(target: string, code: string): boolean {
		const clean = code.trim().toLowerCase();
		const egg = allEggs.find(
			(e) => e.trigger.type === 'code' && e.trigger.target === target && e.trigger.code.toLowerCase() === clean
		);
		if (egg) award(egg);
		return !!egg;
	},

	/** Открыть пасхалку из кода (для trigger.type = manual) */
	trigger(id: string) {
		const egg = allEggs.find((e) => e.id === id);
		if (egg) award(egg);
		else console.warn(`[eggs] пасхалка "${id}" не найдена в eggs.json`);
	},

	isFound(id: string): boolean {
		return !!progress.found[id];
	},

	hasItem(item: string): boolean {
		return progress.items.includes(item);
	},

	isChapterUnlocked(slug: string): boolean {
		return progress.unlockedChapters.includes(slug);
	},

	/** Сбросить весь прогресс (для тестов и «начать заново») */
	reset() {
		for (const k of Object.keys(progress.found)) delete progress.found[k];
		progress.items.length = 0;
		progress.unlockedChapters.length = 0;
		persist();
	}
};
