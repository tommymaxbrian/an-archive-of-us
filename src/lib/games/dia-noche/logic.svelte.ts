/**
 * DIA NOCHE: LAST CALL — правила игры без графики.
 * Кошелёк, пьяность, «трава», одобрение бармена, квесты персонажей, диалоги, мысли, концовка.
 * Движок (engines/dianoche/) сообщает сюда: на что смотрит игрок (interact), где он (setArea),
 * что он разбил (breakThing), крикнул (shout); каждый кадр вызывает tick(dt).
 * Интерфейс (DiaNoche.svelte) читает `game` и вызывает choose()/pause()/restart().
 */
import T from '#content/games/dia-noche/texts.json';
import { audio } from '#lib/audio/audio.svelte.ts';
import type { SoundId } from '#lib/audio/sounds.ts';
import { CFG, type DrinkId, drinkIds, freeChance } from './config.ts';

export type Mode = 'title' | 'play' | 'dialog' | 'pause' | 'blackout' | 'ending';
export type Area = 'inside' | 'terrace' | 'street' | 'toilet';
export type Carry = null | 'vinyl' | 'dishes' | 'lighter' | 'glass';
export type Who = 'bartender' | 'yarik' | 'masha' | 'liza' | 'lucas' | 'artur' | 'dj' | 'dancer' | 'couple' | 'you' | '';

export interface Choice {
	label: string;
	run: () => void;
}
export interface Dialog {
	who: Who;
	text: string;
	choices: Choice[];
	/** выбранная колесом/стрелками кнопка */
	sel: number;
}

const rnd = Math.random;
const pick = <X>(a: X[]): X => a[Math.floor(rnd() * a.length)];
const fmt = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));

function fresh() {
	return {
		mode: 'title' as Mode,
		prev: 'play' as Mode,
		/** игровое время, сек (идёт только в режиме play/dialog) */
		t: 0,
		money: CFG.startMoney,
		drunk: 0,
		high: 0,
		approval: CFG.approval.start,
		area: 'inside' as Area,
		carry: null as Carry,
		dishes: 0,
		/** что сейчас под прицелом — подсказка «E — …» */
		prompt: '',
		dialog: null as Dialog | null,
		thought: '',
		thoughtUntil: 0,
		toasts: [] as { id: number; text: string; good: boolean; until: number }[],
		/** счётчик глотков — движок по нему играет анимацию стакана */
		sips: 0,
		/** сколько раз игрок с чем-то взаимодействовал (для событий вечера) */
		interactions: 0,
		freeNext: 0,
		freeWins: 0,
		jokes: [] as string[],
		shoutNext: 0,
		nextRandom: 25,
		seen: [] as string[],
		/** отложенные мысли: [время, ключ] */
		later: [] as [number, string][],
		/** интенсивность эффектов 0..1 (меню паузы); уважает «меньше движения» */
		fx: 1,
		f: {
			vinylFixed: false,
			dishesDone: false,
			lighterFound: false,
			lighterAsked: false,
			glassDone: false,
			yarikPaid: false,
			yarikSmoked: false,
			arturPaid: false,
			lizaWasted: false,
			/** Лиза идёт за игроком: в туалет или к Лукасу */
			lizaFollow: '' as '' | 'toilet' | 'lucas',
			lizaHelped: false,
			lucasPending: false,
			lucasArrived: false,
			lucasIntro: false,
			lucasDrinks: 0,
			broken: [] as string[],
			shouts: 0,
			/** Маша уже рассказала эти подсказки */
			told: [] as string[]
		},
		stats: { drinks: 0, spent: 0, free: 0, tasks: 0 }
	};
}

export const game = $state(fresh());

let toastId = 0;

function sfx(id: SoundId) {
	void audio.sfx(id);
}

/* ---------- мысли, тосты ---------- */

/** Мысль из словаря (один раз за игру) или произвольный текст */
export function think(key: keyof typeof T.thoughts | string, once = true) {
	const text = (T.thoughts as Record<string, unknown>)[key];
	const line = typeof text === 'string' ? text : key;
	if (once && game.seen.includes(key)) return;
	// пока видна другая мысль — эта подождёт своей очереди
	if (once && game.thought && game.t < game.thoughtUntil) {
		if (!game.later.some((l) => l[1] === key)) game.later.push([game.t, key]);
		return;
	}
	if (once) game.seen.push(key);
	game.thought = line;
	game.thoughtUntil = game.t + CFG.thoughts.showSec;
}

function toast(text: string, good = true) {
	game.toasts.push({ id: ++toastId, text, good, until: game.t + 2.6 });
}

function approve(n: number) {
	if (!n) return;
	const before = game.approval;
	game.approval = Math.max(0, Math.min(100, game.approval + n));
	const d = game.approval - before;
	if (d) toast(fmt(d > 0 ? T.toasts.approvalUp : T.toasts.approvalDown, { n: Math.abs(d) }), d > 0);
	if (game.approval <= 20) think('approvalLow');
	if (game.approval >= 75) think('approvalHigh');
}

function taskDone() {
	game.stats.tasks++;
	toast(T.toasts.task);
	sfx('discover');
}

/* ---------- уровни, напитки ---------- */

export function level(d = game.drunk) {
	let i = 0;
	CFG.levels.forEach((v, k) => {
		if (d >= v) i = k;
	});
	return i;
}

export function moodIndex() {
	const a = game.approval;
	return a < 15 ? 0 : a < 35 ? 1 : a < 60 ? 2 : a < 80 ? 3 : 4;
}

/** Выпить: source — кто платит ('self' | 'free' | имя друга) */
function drink(kind: DrinkId, source: string) {
	const d = CFG.drinks[kind];
	const was = level();
	game.drunk = Math.min(CFG.maxDrunk, game.drunk + d.drunk);
	game.stats.drinks++;
	if (source === 'self') {
		game.money = Math.round((game.money - d.price) * 100) / 100;
		game.stats.spent += d.price;
	} else game.stats.free++;
	game.sips++;
	sfx('gulp');
	toast(fmt(T.toasts.drink, { n: d.drunk }));
	const now = level();
	if (now > was && now < 5) think('lvl' + now);
	if (game.money < CFG.drinks.beer.price) think(game.money <= 0 ? 'broke' : 'lowMoney');
	if (game.drunk >= CFG.maxDrunk) blackout();
}

function blackout() {
	game.dialog = null;
	game.mode = 'blackout';
	game.prompt = '';
}

/** Движок закончил анимацию падения — показать достижение */
export function showEnding() {
	if (game.mode !== 'blackout') return;
	game.mode = 'ending';
	sfx('fanfare');
}

/* ---------- диалоги ---------- */

function open(who: Who, text: string, choices: Choice[]) {
	game.dialog = { who, text, choices, sel: 0 };
	game.mode = 'dialog';
	sfx('open');
}

export function close() {
	game.dialog = null;
	if (game.mode === 'dialog') game.mode = 'play';
}

/** Последовательность реплик (катсцена); end — что делать после */
function say(lines: string[][], end?: () => void, i = 0) {
	if (i >= lines.length) {
		close();
		end?.();
		return;
	}
	const [who, text] = lines[i];
	open((who || '') as Who, text, [{ label: T.cutscenes.next, run: () => say(lines, end, i + 1) }]);
}

/** Реплика и кнопка «дальше»; потом — then() */
function reply(who: Who, text: string, then?: () => void) {
	open(who, text, [{ label: T.cutscenes.next, run: () => (then ? then() : close()) }]);
}

export function choose(i: number) {
	const c = game.dialog?.choices[i];
	if (!c) return;
	sfx('click');
	c.run();
}

/** Слова в диалогах пьяного — заплетаются */
const slur = (plain: string, drunk: string) => (game.drunk >= 60 ? drunk : plain);

/* ---------- бармен ---------- */

function bartender(text?: string) {
	const greet = text ?? pick(game.approval < 25 ? T.bartender.greetLow : game.approval >= 70 ? T.bartender.greetHigh : T.bartender.greet);
	const ch: Choice[] = drinkIds.map((id) => ({
		label: fmt(T.bartender.choiceBuy, { drink: T.drinks[id], price: CFG.drinks[id].price }),
		run: () => buy(id)
	}));
	ch.push({ label: slur(T.bartender.choiceFree, T.bartender.choiceFreeDrunk), run: askFree });
	const left = T.bartender.jokes.filter((j) => !game.jokes.includes(j.id) && (j.id !== 'drunk' || game.drunk >= 60));
	if (left.length) ch.push({ label: slur(T.bartender.choiceJoke, T.bartender.choiceJokeDrunk), run: jokes });
	ch.push({ label: T.bartender.choiceBye, run: close });
	open('bartender', greet, ch);
}

function buy(id: DrinkId) {
	const price = CFG.drinks[id].price;
	if (game.money < price) {
		sfx('deny');
		reply('bartender', fmt(pick(T.bartender.poor), { money: game.money.toFixed(2) }), () => bartender());
		return;
	}
	sfx('coin');
	drink(id, 'self');
	if (game.mode === 'blackout') return;
	reply('bartender', pick(T.bartender.bought[id]));
}

function askFree() {
	if (game.t < game.freeNext) {
		reply('bartender', pick(T.bartender.freeCooldown));
		return;
	}
	game.freeNext = game.t + CFG.free.cooldownSec;
	if (rnd() < freeChance(game.approval, game.freeWins)) {
		game.freeWins++;
		toast(T.toasts.free);
		reply('bartender', pick(T.bartender.freeYes), () => {
			close();
			drink(CFG.free.drink, 'free');
			approve(CFG.approval.freeDrinkSuccess);
		});
	} else {
		sfx('deny');
		reply('bartender', pick(T.bartender.freeNo));
	}
}

function jokes() {
	const left = T.bartender.jokes.filter((j) => !game.jokes.includes(j.id) && (j.id !== 'drunk' || game.drunk >= 60));
	if (!left.length) return reply('bartender', T.bartender.jokesDone);
	open(
		'bartender',
		T.bartender.jokeIntro,
		left.map((j) => ({
			label: j.label,
			run: () => {
				game.jokes.push(j.id);
				say([['you', j.text]], () => {
					const n = j.id === 'good' ? CFG.approval.jokeGood : j.id === 'bad' ? CFG.approval.jokeBad : CFG.approval.jokeMeh;
					reply('bartender', j.reply);
					if (n < 0) sfx('deny');
					approve(n);
				});
			}
		}))
	);
}

/* ---------- друзья ---------- */

function yarik() {
	if (game.f.yarikSmoked) {
		const ch: Choice[] = [{ label: T.yarik.choiceDrink, run: () => reply('yarik', T.yarik.drinkHigh) }];
		ch.push({ label: T.yarik.choiceSmoke, run: () => reply('yarik', T.yarik.smokeDone) });
		ch.push({ label: T.yarik.choiceBye, run: close });
		return open('yarik', pick(T.yarik.greetHigh), ch);
	}
	const ch: Choice[] = [
		{
			label: T.yarik.choiceDrink,
			run: () => {
				if (game.f.yarikPaid) return reply('yarik', T.yarik.drinkDone);
				game.f.yarikPaid = true;
				reply('yarik', T.yarik.drinkYes, () => {
					close();
					drink(CFG.friends.drink, 'yarik');
				});
			}
		}
	];
	if (game.carry === 'lighter')
		ch.push({
			label: T.yarik.choiceLighter,
			run: () => {
				game.carry = null;
				game.f.lighterFound = true;
				taskDone();
				smokeOffer();
			}
		});
	else
		ch.push({
			label: T.yarik.choiceSmoke,
			run: () => {
				if (!game.f.lighterFound) {
					game.f.lighterAsked = true;
					return reply('yarik', T.yarik.noLighter);
				}
				smokeOffer();
			}
		});
	ch.push({ label: T.yarik.choiceBye, run: close });
	open('yarik', pick(T.yarik.greet), ch);
	if (!game.f.yarikPaid) think('yarikMoney');
}

function smokeOffer() {
	if (!game.f.yarikPaid) think('yarikBeforeSmoke');
	open('yarik', T.yarik.gotLighter, [
		{
			label: T.yarik.smokeYes,
			run: () =>
				say(T.cutscenes.smoke, () => {
					game.f.yarikSmoked = true;
					game.high = CFG.high.start;
					sfx('lighter');
					think('high');
				})
		},
		{ label: T.yarik.smokeNo, run: () => reply('yarik', T.yarik.smokeRefused) }
	]);
}

function masha() {
	open('masha', pick(T.masha.greet), [
		{ label: T.masha.choiceNews, run: mashaNews },
		{ label: T.masha.choiceDrink, run: () => reply('masha', pick(T.masha.drinkNo)) },
		{ label: T.masha.choiceBye, run: close }
	]);
}

/** Маша: самая важная новость сейчас; приход Лукаса — первым делом */
function mashaNews() {
	const f = game.f;
	if (f.lucasPending && !f.lucasArrived) {
		f.lucasArrived = true;
		f.lucasPending = false;
		sfx('discover');
		return say(T.cutscenes.lucasArrive, () => think('lucasArrived'));
	}
	const H = T.masha.hints;
	const all: [keyof typeof H, boolean][] = [
		['lucasTip', f.lucasArrived && !f.lucasIntro],
		['lizaWasted', f.lizaWasted && !f.lizaHelped],
		['lighter', f.lighterAsked && !f.lighterFound && game.carry !== 'lighter'],
		['yarik', !f.yarikPaid && !f.yarikSmoked],
		['dishes', !f.dishesDone],
		['vinyl', !f.vinylFixed],
		['joke', !game.jokes.includes('good')],
		['shout', true],
		['artur', !f.arturPaid],
		['lucasSoon', !f.lucasArrived]
	];
	const ok = all.filter(([, c]) => c).map(([k]) => k);
	// сначала то, что ещё не рассказывала; срочное (Лукас, Лиза) повторяет
	const next = ok.find((k) => !f.told.includes(k) || k === 'lucasTip' || k === 'lizaWasted') ?? 'generic';
	if (!f.told.includes(next)) f.told.push(next);
	reply('masha', H[next], masha);
}

function artur() {
	open('artur', pick(T.artur.greet), [
		{
			label: T.artur.choiceDrink,
			run: () => {
				if (game.f.arturPaid) return reply('artur', T.artur.drinkDone);
				game.f.arturPaid = true;
				reply('artur', T.artur.drinkYes, () => {
					close();
					drink(CFG.friends.drink, 'artur');
				});
			}
		},
		{ label: T.artur.choiceBye, run: close }
	]);
}

function liza() {
	const f = game.f;
	if (f.lizaFollow === 'toilet') return reply('liza', pick(T.liza.following));
	if (f.lizaFollow === 'lucas') return reply('liza', pick(T.liza.following));
	if (f.lizaWasted && !f.lizaHelped)
		return open('liza', pick(T.liza.wasted), [
			{
				label: T.liza.choiceHelp,
				run: () => {
					f.lizaFollow = 'toilet';
					close();
				}
			},
			{ label: T.liza.choiceWait, run: close }
		]);
	const ch: Choice[] = [];
	if (f.lucasArrived && !f.lucasIntro)
		ch.push({
			label: T.liza.choiceIntro,
			run: () =>
				reply('liza', T.liza.introGo, () => {
					f.lizaFollow = 'lucas';
					close();
				})
		});
	ch.push({ label: T.liza.choiceBye, run: close });
	const text = f.lucasIntro ? pick(T.liza.after) : f.lizaHelped ? pick(T.liza.helped) : pick(T.liza.greet);
	open('liza', text, ch);
}

function lucas() {
	const f = game.f;
	if (!f.lucasIntro) {
		if (!game.seen.includes('lucasNeedsLiza')) think('lucasNeedsLiza');
		return open('lucas', pick(T.lucas.greet), [
			{ label: T.lucas.choiceDrink, run: () => reply('lucas', T.lucas.drinkNo) },
			{ label: T.lucas.choiceBye, run: close }
		]);
	}
	open('lucas', pick(T.lucas.greetGen), [
		{
			label: T.lucas.choiceDrink,
			run: () => {
				if (f.lucasDrinks >= CFG.friends.lucas) return reply('lucas', T.lucas.drinkDone);
				const line = T.lucas.drinkYes[Math.min(f.lucasDrinks, T.lucas.drinkYes.length - 1)];
				f.lucasDrinks++;
				reply('lucas', line, () => {
					close();
					drink(CFG.friends.drink, 'lucas');
				});
			}
		},
		{ label: T.lucas.choiceBye, run: close }
	]);
}

/** Движок: Лиза дошла с игроком до цели (туалет / Лукас) */
export function lizaArrived() {
	const f = game.f;
	if (f.lizaFollow === 'toilet') {
		f.lizaFollow = '';
		say(T.cutscenes.toilet, () => {
			f.lizaHelped = true;
			taskDone();
		});
	} else if (f.lizaFollow === 'lucas') {
		f.lizaFollow = '';
		say(T.cutscenes.intro, () => {
			f.lucasIntro = true;
			sfx('discover');
			think('lucasFlush');
		});
	}
}

/* ---------- предметы ---------- */

const holding = () => {
	if (!game.carry) return false;
	think('handsFull', false);
	sfx('deny');
	return true;
};

/** Взаимодействие с тем, на что смотрит игрок (id из движка) */
export function interact(id: string) {
	if (game.mode !== 'play') return;
	game.interactions++;
	const N = T.npc;
	switch (id) {
		case 'bartender':
			return bartender();
		case 'counter':
			if (game.carry === 'dishes') {
				game.carry = null;
				game.f.dishesDone = true;
				sfx('clink');
				reply('bartender', T.bartender.dishes);
				approve(CFG.approval.dishes);
				taskDone();
			} else if (game.carry === 'glass') {
				game.carry = null;
				game.f.glassDone = true;
				sfx('clink');
				reply('bartender', T.bartender.glass);
				approve(CFG.approval.glass);
				taskDone();
			} else bartender();
			return;
		case 'yarik':
			return yarik();
		case 'masha':
			return masha();
		case 'artur':
			return artur();
		case 'liza':
			return liza();
		case 'lucas':
			return lucas();
		case 'dj':
			return reply('dj', pick(N.dj));
		case 'dancer':
			return reply('dancer', pick(N.dancer));
		case 'couple':
			return reply('couple', pick(N.couple));
		case 'foosball':
			return reply('', pick(N.foosball));
		case 'slot':
			return reply('', pick(N.slot));
		case 'jukebox':
			return reply('', pick(N.jukebox));
		case 'vinyl':
			if (holding()) return;
			game.carry = 'vinyl';
			sfx('scratch');
			return;
		case 'hook':
			if (game.carry !== 'vinyl') return;
			game.carry = null;
			game.f.vinylFixed = true;
			sfx('scratch');
			toast(T.bartender.vinyl);
			approve(CFG.approval.vinyl);
			taskDone();
			return;
		case 'lighter':
			if (holding()) return;
			game.carry = 'lighter';
			sfx('lighter');
			return;
		case 'toiletGlass':
			if (holding()) return;
			game.carry = 'glass';
			sfx('clink');
			return;
		default:
			if (id.startsWith('glass')) {
				if (game.carry && game.carry !== 'dishes') return void holding();
				game.carry = 'dishes';
				game.dishes++;
				sfx('clink');
			}
	}
}

/** Подсказка «E — …» для объекта (движок спрашивает, можно ли с ним сейчас что-то сделать) */
export function promptFor(id: string): string {
	const P = T.prompts;
	switch (id) {
		case 'bartender':
			return P.order;
		case 'counter':
			return game.carry === 'dishes' ? P.dropDishes : game.carry === 'glass' ? P.dropGlass : P.order;
		case 'vinyl':
			return P.pickVinyl;
		case 'hook':
			return game.carry === 'vinyl' ? P.hangVinyl : '';
		case 'lighter':
			return P.pickLighter;
		case 'toiletGlass':
			return P.pickToiletGlass;
		case 'liza':
			return game.f.lizaWasted && !game.f.lizaHelped ? P.helpLiza : game.f.lucasArrived && !game.f.lucasIntro ? P.inviteLiza : P.talk;
		case 'foosball':
			return P.foosball;
		case 'slot':
			return P.slot;
		case 'jukebox':
			return P.jukebox;
		default:
			return id.startsWith('glass') ? P.pickGlass : P.talk;
	}
}

/** Движок: игрок на улице нажал Q */
export function shout() {
	if (game.mode !== 'play' || game.area === 'inside' || game.area === 'toilet') return;
	if (game.t < game.shoutNext) return;
	game.shoutNext = game.t + CFG.shoutCooldownSec;
	game.f.shouts++;
	sfx('shout');
	toast(pick(T.bartender.shout), false);
	approve(CFG.approval.shout);
	think('shouted');
}

/** Движок: пьяный игрок задел хрупкую вещь */
export function breakThing(id: string) {
	if (game.f.broken.includes(id) || game.drunk < CFG.breakFromDrunk) return false;
	if (rnd() > CFG.breakChance) return false;
	game.f.broken.push(id);
	sfx('crash');
	toast(pick(T.bartender.break), false);
	approve(CFG.approval.breakThing);
	think('broke2', false);
	return true;
}

/** Движок: игрок перешёл в другую зону */
export function setArea(a: Area) {
	if (game.area === a) return;
	game.area = a;
	if (a === 'terrace') {
		think('terrace');
		if (!game.f.dishesDone) game.later.push([game.t + 6, 'dishes']);
		game.later.push([game.t + 14, 'shoutHint']);
	}
	if (a === 'street' && !game.f.vinylFixed) think('vinylStreet');
	if (a === 'toilet') think('toilet');
}

/* ---------- ход времени и события вечера ---------- */

export function tick(dt: number) {
	if (game.mode !== 'play' && game.mode !== 'dialog') return;
	game.t += dt;
	const E = CFG.events;
	const f = game.f;
	if (game.mode === 'play') {
		if (game.drunk > 0 && game.drunk < CFG.maxDrunk) game.drunk = Math.max(0, game.drunk - (CFG.soberPerMinute * dt) / 60);
		if (game.high > 0) game.high = Math.max(CFG.high.floor, game.high - (CFG.high.perMinute * dt) / 60);
	}
	// Лиза напивается — не сразу, а когда вечер разгулялся
	if (!f.lizaWasted && ((game.t > E.lizaWastedAfter && (game.drunk >= E.lizaWastedDrunk || game.interactions >= E.lizaWastedInteractions)) || game.t > E.lizaWastedForce)) {
		f.lizaWasted = true;
		think('lizaWasted');
	}
	// Лукас «пришёл» — но появится, только когда Маша скажет
	if (f.lizaWasted && !f.lucasPending && !f.lucasArrived && (f.lizaHelped || game.drunk >= E.lucasDrunk || game.t > E.lucasForce)) {
		f.lucasPending = true;
		think('lucasPending');
	}
	if (game.thought && game.t > game.thoughtUntil) game.thought = '';
	if (game.later.length && !game.thought && game.later[0][0] < game.t) {
		const key = game.later.shift()![1];
		// подсказка про крик — только если игрок всё ещё на улице
		if (key !== 'shoutHint' || game.area === 'terrace' || game.area === 'street') think(key);
	}
	if (game.toasts.length && game.toasts[0].until < game.t) game.toasts = game.toasts.filter((x) => x.until >= game.t);
	// случайная мысль, если давно было тихо
	if (game.mode === 'play' && game.t > game.nextRandom) {
		const R = CFG.thoughts;
		game.nextRandom = game.t + R.randomMinSec + rnd() * (R.randomMaxSec - R.randomMinSec);
		if (!game.thought) {
			const pool = (game.drunk >= 55 ? T.thoughts.randomDrunk : T.thoughts.random).filter((x) => !game.seen.includes(x));
			if (pool.length) think(pick(pool));
		}
	}
}

/** Текущее задание (строка в углу) */
export function task(): string {
	const f = game.f;
	const K = T.tasks;
	if (f.lizaFollow === 'toilet') return K.lizaFollow;
	if (f.lizaFollow === 'lucas') return K.lucasFollow;
	if (f.lizaWasted && !f.lizaHelped) return K.liza;
	if (f.lucasPending) return K.lucasNews;
	if (f.lucasArrived && !f.lucasIntro) return K.lucasIntro;
	if (f.lucasIntro && f.lucasDrinks < CFG.friends.lucas) return K.lucasPay;
	if (game.drunk >= 85) return K.close;
	if (game.money < CFG.drinks.beer.price) return K.broke;
	return K.start;
}

/* ---------- старт, пауза, рестарт ---------- */

export function start() {
	game.mode = 'play';
	void audio.unlock();
	if (!game.seen.includes('start')) think('start');
}

export function pause() {
	if (game.mode === 'play' || game.mode === 'dialog') {
		game.prev = game.mode;
		game.mode = 'pause';
	}
}

export function resume() {
	if (game.mode === 'pause') game.mode = game.prev;
}

export function restart() {
	const fx = game.fx;
	Object.assign(game, fresh(), { fx });
	game.mode = 'play';
	think('start');
}

/** Сброс в начальное состояние (при закрытии игры) */
export function reset() {
	const fx = game.fx;
	Object.assign(game, fresh(), { fx });
}
