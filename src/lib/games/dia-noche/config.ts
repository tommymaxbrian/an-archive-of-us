/**
 * DIA NOCHE: LAST CALL — все числа баланса в одном месте.
 * Меняем здесь, логика (logic.svelte.ts) и движок (engines/dianoche/) только читают.
 */
export type DrinkId = 'beer' | 'wine' | 'gin';

export const CFG = {
	startMoney: 20,
	/** цена (€) и сколько «пьяности» добавляет */
	drinks: {
		beer: { price: 3, drunk: 12 },
		wine: { price: 3, drunk: 14 },
		gin: { price: 6, drunk: 22 }
	} satisfies Record<DrinkId, { price: number; drunk: number }>,
	/** пьяность медленно уходит сама (в минуту игрового времени) — чтобы был смысл не тянуть */
	soberPerMinute: 1,
	maxDrunk: 100,
	/** пороги состояний (нижняя граница) */
	levels: [0, 25, 50, 75, 90, 100],

	approval: {
		start: 40,
		vinyl: 10,
		dishes: 10,
		glass: 5,
		lighter: 0,
		jokeGood: 15,
		jokeMeh: 0,
		jokeBad: -12,
		shout: -10,
		breakThing: -15,
		freeDrinkSuccess: 3
	},
	/** шанс бесплатного: clamp(base + approval * k, min, max); после каждой удачи шанс ниже на penalty */
	free: { base: 10, k: 0.7, min: 5, max: 80, cooldownSec: 40, penaltyPerSuccess: 12, drink: 'beer' as DrinkId },
	/** сколько напитков могут оплатить друзья (и каких) */
	friends: { yarik: 1, artur: 1, lucas: 4, drink: 'gin' as DrinkId },
	/** «трава» с Яриком: стартовое значение и спад в минуту */
	high: { start: 80, perMinute: 9, floor: 0 },
	dishesCount: 4,
	shoutCooldownSec: 8,
	/** ломать вещи можно только с этой пьяности, шанс при столкновении */
	breakFromDrunk: 75,
	breakChance: 0.4,

	/** события вечера (секунды игрового времени) */
	events: {
		lizaWastedAfter: 150,
		lizaWastedDrunk: 30,
		lizaWastedInteractions: 8,
		lizaWastedForce: 330,
		lucasDrunk: 55,
		lucasForce: 540
	},
	/** внутренний голос: пауза между случайными мыслями и время показа */
	thoughts: { showSec: 5.5, randomMinSec: 35, randomMaxSec: 65 },

	/** движение */
	move: { walk: 2.6, run: 4.3, radius: 0.3, eye: 1.62, reach: 2.7 },
	/** эффекты по уровню пьяности 0..1 (умножаются на «интенсивность эффектов» из меню) */
	fx: { sway: 0.06, drift: 0.9, turnLag: 0.88, wave: 1, blurFrom: 0.72, doubleFrom: 0.85 }
};

export const drinkIds: DrinkId[] = ['beer', 'wine', 'gin'];

/** шанс бесплатного напитка 0..1 при текущем одобрении и числе прошлых удач */
export function freeChance(approval: number, successes: number) {
	const f = CFG.free;
	const c = f.base + approval * f.k - successes * f.penaltyPerSuccess;
	return Math.min(f.max, Math.max(f.min, c)) / 100;
}
