/**
 * DIA NOCHE: LAST CALL — все числа баланса в одном месте.
 * Меняем здесь, логика (logic.svelte.ts) и движок (engines/dianoche/) только читают.
 *
 * Баланс вечера (v2): все источники, кроме Лукаса, дают максимум ~95 «пьяности», и только при
 * идеальной игре. Обычно игрок подходит к финалу с 70–90 — последние напитки ставит Лукас.
 *   деньги: 6 × вино = 54 (€18)   · Ярик: 1 джин = 13   · Артурчик (за жигу): 1 джин = 13
 *   стакан-загадка: пиво = 5      · бармен бесплатно: максимум 2 × пиво = 10        → 95 < 100
 */
export type DrinkId = 'beer' | 'wine' | 'gin';

export const CFG = {
	startMoney: 20,
	/** цена (€) и сколько «пьяности» добавляет: пиво < вино < джин-тоник */
	drinks: {
		beer: { price: 3, drunk: 5 },
		wine: { price: 3, drunk: 9 },
		gin: { price: 6, drunk: 13 }
	} satisfies Record<DrinkId, { price: number; drunk: number }>,
	/** пьяность сама не уходит — иначе финал мог бы стать недостижимым */
	soberPerMinute: 0,
	maxDrunk: 100,
	/** страховка: напитки не от Лукаса не поднимут выше этого (при текущих числах не срабатывает) */
	nonLucasMax: 99,
	/** пороги состояний (нижняя граница) */
	levels: [0, 25, 50, 75, 90, 100],

	approval: {
		start: 40,
		vinyl: 10,
		dishes: 10,
		glass: 5,
		jokeGood: 15,
		jokeMeh: 0,
		jokeBad: -12,
		shout: -10,
		breakThing: -15,
		freeDrinkSuccess: 3
	},
	/**
	 * Бесплатный напиток у бармена — бросок «кубика» 1..100:
	 * шанс % = clamp(base + approval × k − удачи × penalty, min, max); успех, если бросок ≤ шанс.
	 * Даже при 100 одобрения шанс ≤ max (всегда можно провалиться), при 0 — ≥ min.
	 */
	free: { base: 10, k: 0.7, min: 5, max: 80, cooldownSec: 30, penaltyPerSuccess: 12, maxWins: 2, drink: 'beer' as DrinkId },
	/** напиток от друзей (Ярик — один, Артурчик — один за жигу) */
	friends: { drink: 'gin' as DrinkId },
	/** финал Лукаса: когда игрок уже почти в хлам (или ему больше неоткуда пить) */
	/** финал: сколько секунд «ждать чуда» после того, как все дела сделаны */
	lucas: { wait: 5 },
	/** Лукас приходит заранее и о нём говорят (старый вариант). false — он сюрприз финала */
	lucasEarly: false as boolean,
	/** «трава» с Яриком: стартовое значение и спад в минуту */
	high: { start: 80, perMinute: 9, floor: 0 },
	dishesCount: 4,
	shoutCooldownSec: 8,
	/** ломать вещи можно только с этой пьяности, шанс при столкновении */
	breakFromDrunk: 70,
	breakChance: 0.4,

	/** события вечера (секунды игрового времени) */
	events: {
		lizaWastedAfter: 200,
		lizaWastedDrunk: 35,
		lizaWastedInteractions: 12,
		lizaWastedForce: 420,
		/** Лукас приходит после помощи Лизе — или просто поздно вечером */
		lucasAfterHelp: 4,
		lucasForce: 720
	},
	/** внутренний голос: пауза между случайными мыслями, время показа, подсказки по заданиям */
	thoughts: { showSec: 5.5, randomMinSec: 40, randomMaxSec: 75, hintGapSec: 38, hintFirstSec: 45 },

	/** движение */
	move: { walk: 2.6, run: 4.3, radius: 0.3, eye: 1.62, reach: 2.7 },
	/** эффекты по уровню пьяности 0..1 (умножаются на «интенсивность эффектов» из меню) */
	fx: { sway: 0.06, drift: 0.9, turnLag: 0.88, wave: 1, blurFrom: 0.8, doubleFrom: 0.88 }
};

export const drinkIds: DrinkId[] = ['beer', 'wine', 'gin'];

/** Шанс бесплатного напитка в целых процентах — ровно то, что видит игрок и с чем сравнивается бросок */
export function freeChance(approval: number, successes: number) {
	const f = CFG.free;
	const c = f.base + approval * f.k - successes * f.penaltyPerSuccess;
	return Math.round(Math.min(f.max, Math.max(f.min, c)));
}
