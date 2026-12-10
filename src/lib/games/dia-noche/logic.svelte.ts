/**
 * DIA NOCHE: LAST CALL — правила игры без графики.
 * Кошелёк, пьяность, «трава», одобрение бармена (с числом и броском «кубика»), квесты персонажей,
 * диалоги, внутренний голос с подсказками по ступеням, финал Лукаса, концовка.
 * Движок (engines/dianoche/) сообщает сюда: на что смотрит игрок (interact), где он (setArea),
 * что он разбил (breakThing), крикнул (shout), что рядом жига (nearLighter); каждый кадр вызывает tick(dt).
 * Интерфейс (DiaNoche.svelte) читает `game` и вызывает choose()/pause()/restart().
 *
 * Сюжет вечера: деньги и помощь бару → Ярик (угощает / курит) → Артурчик (жига) → Лиза (туалет) →
 * Ярик сообщает, что пришёл Лукас → когда ВСЕ дела сделаны и игрок почти в хлам, Лукас сам угощает
 * последними напитками → отключка. Без Лукаса до 100 не дойти (см. баланс в config.ts).
 */
import T from '#content/games/dia-noche/texts.json';
import { audio } from '#lib/audio/audio.svelte.ts';
import type { SoundId } from '#lib/audio/sounds.ts';
import { CFG, type DrinkId, drinkIds, freeChance } from './config.ts';

export type Mode = 'title' | 'play' | 'dialog' | 'pause' | 'blackout' | 'ending';
export type Area = 'inside' | 'terrace' | 'street' | 'toilet';
export type Carry = null | 'vinyl' | 'dishes' | 'lighter' | 'glass';
export type Who = 'bartender' | 'yarik' | 'masha' | 'liza' | 'lucas' | 'artur' | 'dj' | 'crowd' | 'you' | '';
type HintKey = keyof typeof T.hints;
type ApprovalKey = Exclude<keyof typeof T.approval, 'line' | 'same'>;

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
/** Бросок на бесплатный напиток: шанс и результат — целые 1..100, успех при value ≤ chance */
export interface Roll {
	approval: number;
	chance: number;
	value: number;
	ok: boolean;
	/** сколько секунд уже крутится (анимация в интерфейсе) */
	t: number;
	done: boolean;
}

const rnd = Math.random;
const pick = <X>(a: X[]): X => a[Math.floor(rnd() * a.length)];
const fmt = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));
const ROLL_SEC = 1.6;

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
		/** последнее изменение одобрения — интерфейс анимирует полосу */
		apprFlash: { id: 0, d: 0 },
		area: 'terrace' as Area,
		carry: null as Carry,
		/** стаканов в руках */
		dishes: 0,
		/** что сейчас под прицелом — подсказка «E — …» */
		prompt: '',
		/** с кем говорим (id из движка) — чтобы камера смотрела на нужного человека */
		talkTo: '',
		dialog: null as Dialog | null,
		roll: null as Roll | null,
		thought: '',
		thoughtUntil: 0,
		toasts: [] as { id: number; text: string; good: boolean; until: number }[],
		/** счётчик глотков — движок по нему играет анимацию стакана */
		sips: 0,
		/** сколько раз игрок с чем-то взаимодействовал (для событий вечера) */
		interactions: 0,
		freeNext: 0,
		freeWins: 0,
		freeTries: 0,
		jokes: [] as string[],
		shoutNext: 0,
		nextRandom: 30,
		nextHint: CFG.thoughts.hintFirstSec,
		/** ступень подсказки по каждому делу и когда её показывали */
		hintStage: {} as Record<string, number>,
		hintLast: {} as Record<string, number>,
		seen: [] as string[],
		/** отложенные мысли: [время, ключ] */
		later: [] as [number, string][],
		/** интенсивность эффектов 0..1 (меню паузы); уважает «меньше движения» */
		fx: 1,
		f: {
			vinylFixed: false,
			dishesDone: false,
			dishesDelivered: 0,
			jokeDone: false,
			glassDone: false,
			yarikPaid: false,
			yarikSmoked: false,
			arturStarted: false,
			lighterFound: false,
			arturDone: false,
			mysteryDrunk: false,
			lizaWasted: false,
			/** Лиза идёт за игроком в туалет */
			lizaFollow: '' as '' | 'toilet',
			lizaHelped: false,
			lizaHelpedAt: 0,
			lucasPending: false,
			lucasArrived: false,
			/** финал: '' — ещё нет, bar — Лиза и Лукас ждут за стойкой, pouring — Лукас угощает, done — всё */
			lucasFinal: '' as '' | 'bar' | 'pouring' | 'done',
			/** когда были сделаны все дела (-1 — ещё нет) */
			allDoneAt: -1,
			lucasDrinks: 0,
			broken: [] as string[],
			shouts: 0
		},
		stats: { drinks: 0, spent: 0, free: 0, tasks: 0 },
		/** мини-занятия бара (дартс, автомат, песня, настольный футбол) */
		side: { dartsBest: 0, dartsGood: false, jackpots: 0, foosWins: 0, songs: 0, songLiked: false }
	};
}

export const game = $state(fresh());

let toastId = 0;
let flashId = 0;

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
	showThought(line);
}

function showThought(line: string) {
	game.thought = line;
	game.thoughtUntil = game.t + CFG.thoughts.showSec;
	// после любой мысли подсказка подождёт — голос не тараторит
	game.nextHint = Math.max(game.nextHint, game.t + CFG.thoughts.hintGapSec * 0.6);
}

function toast(text: string, good = true) {
	game.toasts.push({ id: ++toastId, text, good, until: game.t + 2.8 });
}

/** Одобрение бармена: число, причина и анимация полосы */
function approve(n: number, reason: ApprovalKey) {
	const before = game.approval;
	game.approval = Math.max(0, Math.min(100, game.approval + n));
	const d = game.approval - before;
	game.apprFlash = { id: ++flashId, d };
	const A = T.approval;
	toast(d === 0 ? fmt(A.same, { reason: A[reason] }) : fmt(A.line, { reason: A[reason], sign: d > 0 ? '+' : '−', n: Math.abs(d) }), d >= 0);
	if (game.approval <= 20) think('approvalLow');
	if (game.approval >= 75) think('approvalHigh');
}

function taskDone() {
	game.stats.tasks++;
	toast(T.toasts.task);
	sfx('discover');
	if (allRequired() && !game.seen.includes('allDone')) game.later.push([game.t + 3, 'allDone']);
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

/** Выпить: source — кто платит ('self' | 'free' | 'mystery' | имя друга | 'lucas') */
function drink(kind: DrinkId, source: string) {
	const d = CFG.drinks[kind];
	const was = level();
	// до отключки доводит только Лукас (страховка; при текущем балансе сюда не упираемся)
	const cap = source === 'lucas' ? CFG.maxDrunk : CFG.nonLucasMax;
	game.drunk = Math.max(game.drunk, Math.min(cap, game.drunk + d.drunk));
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
	if (source === 'self' && game.money < CFG.drinks.beer.price) think(game.money <= 0 ? 'broke' : 'lowMoney');
	if (game.drunk >= CFG.maxDrunk) blackout();
}

function blackout() {
	game.dialog = null;
	game.roll = null;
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
	game.roll = null;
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

const jokesLeft = () => T.bartender.jokes.filter((j) => !game.jokes.includes(j.id) && (j.id !== 'drunk' || game.drunk >= 60));

function bartender(text?: string) {
	const greet = text ?? pick(game.approval < 25 ? T.bartender.greetLow : game.approval >= 70 ? T.bartender.greetHigh : T.bartender.greet);
	const ch: Choice[] = drinkIds.map((id) => ({
		label: fmt(T.bartender.choiceBuy, { drink: T.drinks[id], price: CFG.drinks[id].price }),
		run: () => buy(id)
	}));
	ch.push({ label: slur(T.bartender.choiceFree, T.bartender.choiceFreeDrunk), run: askFree });
	if (jokesLeft().length) ch.push({ label: slur(T.bartender.choiceJoke, T.bartender.choiceJokeDrunk), run: jokes });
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

/** «Нальёшь бесплатно?» — честный бросок: шанс считается и показывается ДО броска, бросок сравнивается с ним */
function askFree() {
	if (game.freeWins >= CFG.free.maxWins) {
		think('freeLimit');
		return reply('bartender', T.bartender.freeLimit);
	}
	if (game.t < game.freeNext) return reply('bartender', fmt(T.bartender.freeCooldown, { s: Math.ceil(game.freeNext - game.t) }));
	game.freeNext = game.t + CFG.free.cooldownSec;
	game.freeTries++;
	const chance = freeChance(game.approval, game.freeWins);
	const value = 1 + Math.floor(rnd() * 100);
	game.roll = { approval: Math.round(game.approval), chance, value, ok: value <= chance, t: 0, done: false };
	// пока кубик крутится — выбора нет; после — «дальше»
	game.dialog = { who: 'bartender', text: '', choices: [], sel: 0 };
	game.mode = 'dialog';
	sfx('click');
}

/** Кубик докрутился — показать итог и реакцию бармена */
function rollDone() {
	const R = game.roll!;
	R.done = true;
	if (R.ok) {
		game.freeWins++;
		sfx('discover');
		game.dialog = {
			who: 'bartender',
			text: pick(T.bartender.freeYes),
			sel: 0,
			choices: [
				{
					label: T.dice.next,
					run: () => {
						close();
						toast(T.toasts.free);
						drink(CFG.free.drink, 'free');
						if (game.mode !== 'blackout') approve(CFG.approval.freeDrinkSuccess, 'freeDrinkSuccess');
						if (game.freeWins >= CFG.free.maxWins) game.later.push([game.t + 2, 'freeLimit']);
					}
				}
			]
		};
	} else {
		sfx('deny');
		game.dialog = { who: 'bartender', text: pick(T.bartender.freeNo), sel: 0, choices: [{ label: T.dice.next, run: close }] };
	}
}

function jokes() {
	const left = jokesLeft();
	if (!left.length) return reply('bartender', T.bartender.jokesDone);
	open(
		'bartender',
		T.bartender.jokeIntro,
		left.map((j) => ({
			label: j.label,
			run: () => {
				game.jokes.push(j.id);
				say([['you', j.text]], () => {
					const [n, why]: [number, ApprovalKey] = j.id === 'good' ? [CFG.approval.jokeGood, 'jokeGood'] : j.id === 'bad' ? [CFG.approval.jokeBad, 'jokeBad'] : [CFG.approval.jokeMeh, 'jokeMeh'];
					reply('bartender', j.reply);
					if (n < 0) sfx('deny');
					approve(n, why);
					// анекдот рассказан — дело сделано, как бы он ни зашёл
					if (!game.f.jokeDone) {
						game.f.jokeDone = true;
						taskDone();
					}
				});
			}
		}))
	);
}

/* ---------- друзья ---------- */

function yarik() {
	const f = game.f;
	// новость о Лукасе — первым делом
	if (f.lucasPending && !f.lucasArrived) {
		f.lucasArrived = true;
		f.lucasPending = false;
		sfx('discover');
		return reply('yarik', f.yarikSmoked ? T.yarik.lucasNewsHigh : pick(T.yarik.lucasNews), () => {
			close();
			think('lucasArrived');
		});
	}
	const ch: Choice[] = [];
	if (!f.yarikPaid)
		ch.push({
			label: T.yarik.choiceDrink,
			run: () => {
				// покурили — деньги «отпустил»: угощения больше не будет
				if (f.yarikSmoked) return reply('yarik', T.yarik.drinkHigh);
				f.yarikPaid = true;
				reply('yarik', T.yarik.drinkYes, () => {
					close();
					drink(CFG.friends.drink, 'yarik');
				});
			}
		});
	if (!f.yarikSmoked) ch.push({ label: T.yarik.choiceSmoke, run: smokeOffer });
	if (f.lucasArrived) ch.push({ label: T.yarik.choiceLucas, run: () => reply('yarik', T.yarik.lucasWhere) });
	ch.push({ label: T.yarik.choiceBye, run: close });
	open('yarik', pick(f.yarikSmoked ? T.yarik.greetHigh : T.yarik.greet), ch);
	if (!f.yarikPaid && !f.yarikSmoked) think('yarikMoney');
}

function smokeOffer() {
	open('yarik', game.f.yarikPaid ? T.yarik.smokeAskPaid : T.yarik.smokeAsk, [
		{
			label: T.yarik.smokeYes,
			run: () =>
				say(T.cutscenes.smoke, () => {
					game.f.yarikSmoked = true;
					game.high = CFG.high.start;
					sfx('lighter');
					think('high');
					taskDone();
				})
		},
		{ label: T.yarik.smokeNo, run: () => reply('yarik', T.yarik.smokeRefused) }
	]);
}

function masha() {
	const ch: Choice[] = [
		{ label: T.masha.choiceNews, run: mashaAdvice },
		{ label: T.masha.choiceDrink, run: () => reply('masha', pick(T.masha.drinkNo)) }
	];
	// Маша Лукаса не знает: может только удивиться
	if (game.f.lucasArrived) ch.push({ label: T.masha.choiceLucas, run: () => reply('masha', T.masha.lucasWho) });
	ch.push({ label: T.masha.choiceBye, run: close });
	open('masha', pick(T.masha.greet), ch);
}

/** Маша советует самое нужное сейчас — точной подсказкой. Про Лукаса она не знает ничего. */
function mashaAdvice() {
	const key = objectives().find((k) => !LUCAS_KEYS.includes(k));
	if (!key) return reply('masha', T.masha.generic, masha);
	const lines = T.hints[key];
	game.hintStage[key] = lines.length - 1;
	reply('masha', lines[lines.length - 1], masha);
}

function artur() {
	const f = game.f;
	if (f.arturDone) return reply('artur', pick(T.artur.done));
	// жига уже в руках — сразу отдать (даже если он ещё не успел пожаловаться)
	if (game.carry === 'lighter')
		return open('artur', pick(T.artur.greet), [
			{
				label: T.artur.choiceGive,
				run: () => {
					game.carry = null;
					f.lighterFound = true;
					f.arturStarted = true;
					f.arturDone = true;
					sfx('lighter');
					taskDone();
					reply('artur', T.artur.thanks, () => {
						close();
						drink(CFG.friends.drink, 'artur');
					});
				}
			},
			{ label: T.artur.choiceBye, run: close }
		]);
	if (f.arturStarted) return open('artur', pick(T.artur.waiting), [{ label: T.artur.choiceBye, run: close }]);
	const start = (text: string) => () => {
		f.arturStarted = true;
		// первую ступень подсказки он сказал сам
		game.hintStage.lighter = Math.max(game.hintStage.lighter ?? 0, 2);
		reply('artur', text);
	};
	open('artur', T.artur.ask, [
		{ label: T.artur.choiceLook, run: start(T.artur.replyLook) },
		{ label: T.artur.choiceSelf, run: start(T.artur.replySelf) },
		{ label: T.artur.choiceAgain, run: start(T.artur.replyAgain) }
	]);
}

function liza() {
	const f = game.f;
	if (f.lizaFollow === 'toilet') return reply('liza', pick(T.liza.following));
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
	const text = f.lucasArrived ? pick(T.liza.lucasHere) : f.lizaHelped ? pick(T.liza.helped) : pick(T.liza.greet);
	open('liza', text, [{ label: T.liza.choiceBye, run: close }]);
}

/** Лукас: попросить у него выпить нельзя — только поговорить. Угощает он сам, в финале. */
function lucas() {
	const f = game.f;
	if (f.lucasFinal === 'done') return reply('lucas', T.lucas.after);
	open('lucas', pick(T.lucas.greet), [
		{ label: T.lucas.choiceChat, run: () => reply('lucas', pick([...T.lucas.chat, ...T.lucas.busy])) },
		{ label: T.lucas.choiceBye, run: close }
	]);
}

/** Финал: за стойкой Лукас наливает последний, убойный коктейль — и всё */
function lucasFinal() {
	const f = game.f;
	f.lucasFinal = 'pouring';
	game.talkTo = 'lucas';
	say(T.lucas.final, () =>
		reply('lucas', T.lucas.killer, () => {
			close();
			f.lucasDrinks++;
			game.stats.drinks++;
			game.stats.free++;
			game.sips++;
			sfx('gulp');
			toast(fmt(T.toasts.drink, { n: Math.max(1, Math.round(CFG.maxDrunk - game.drunk)) }));
			game.drunk = CFG.maxDrunk;
			f.lucasFinal = 'done';
			blackout();
		})
	);
}

/** Движок: Лиза дошла с игроком до туалета */
export function lizaArrived() {
	const f = game.f;
	if (f.lizaFollow !== 'toilet') return;
	f.lizaFollow = '';
	say(T.cutscenes.toilet, () =>
		open('liza', T.cutscenes.toiletAsk, [
			{
				label: T.cutscenes.hair,
				run: () =>
					say(T.cutscenes.toiletAfter, () => {
						f.lizaHelped = true;
						f.lizaHelpedAt = game.t;
						taskDone();
					})
			}
		])
	);
}

/** Движок: игрок рядом с жигой — внутренний голос подсказывает заглянуть под стул */
export function nearLighter() {
	const f = game.f;
	if (f.arturStarted && !f.lighterFound && game.carry !== 'lighter' && game.mode === 'play') think('lighterNear');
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
	game.talkTo = id;
	const N = T.npc;
	const f = game.f;
	switch (id) {
		case 'bartender':
			// с посудой в руках бармену или стойке — одно и то же: сдать
			if (game.carry !== 'dishes' && game.carry !== 'glass') return bartender();
		// falls through
		case 'counter':
			if (game.carry === 'dishes') {
				f.dishesDelivered += game.dishes;
				game.carry = null;
				game.dishes = 0;
				sfx('clink');
				if (f.dishesDelivered >= CFG.dishesCount) {
					f.dishesDone = true;
					reply('bartender', T.bartender.dishes);
					approve(CFG.approval.dishes, 'dishes');
					taskDone();
				} else reply('bartender', fmt(T.bartender.dishesPartial, { n: f.dishesDelivered }));
			} else if (game.carry === 'glass') {
				game.carry = null;
				f.glassDone = true;
				sfx('clink');
				reply('bartender', T.bartender.glass);
				approve(CFG.approval.glass, 'glass');
			} else bartender();
			return;
		case 'yarik':
			return yarik();
		case 'masha':
			return masha();
		case 'artur':
			return artur();
		case 'liza':
		case 'lucas':
			// финал: подошёл к стойке, где ждут Лиза и Лукас — Лукас угощает
			if (game.f.lucasFinal === 'bar') return lucasFinal();
			return id === 'liza' ? liza() : lucas();
		case 'dj':
			return reply('dj', pick(N.dj));
		case 'foosball':
			return foosball();
		case 'arcade':
			return arcade();
		case 'darts':
			return darts();
		case 'jukebox':
			return jukebox();
		case 'staff':
			return reply('', pick(N.staff));
		case 'busy':
			return reply('', pick(N.busy));
		case 'vinyl':
			if (holding()) return;
			game.carry = 'vinyl';
			sfx('scratch');
			return;
		case 'hook':
			if (game.carry !== 'vinyl') return;
			game.carry = null;
			f.vinylFixed = true;
			sfx('scratch');
			approve(CFG.approval.vinyl, 'vinyl');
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
		case 'mystery':
			if (f.mysteryDrunk) return;
			f.mysteryDrunk = true;
			drink('beer', 'mystery');
			game.later.unshift([game.t + 1.4, 'mystery']);
			return;
		default:
			if (id.startsWith('crowd')) return reply('crowd', pick(N.crowd));
			if (id.startsWith('glass')) {
				if (game.carry && game.carry !== 'dishes') return void holding();
				game.carry = 'dishes';
				game.dishes++;
				sfx('clink');
				toast(fmt(T.toasts.glassCount, { n: f.dishesDelivered + game.dishes }));
			}
	}
}

/* ---------- мини-занятия (просьба автора: «больше фич») ---------- */

const SD = T.side;
/** меткость падает с пьяностью: 1 — трезвый, ~0.2 — в хлам */
const aim = () => Math.max(0.2, 1 - game.drunk / 115);

function darts() {
	open('', SD.darts.intro, [
		{ label: SD.darts.again, run: throwDarts },
		{ label: SD.darts.bye, run: close }
	]);
}

function throwDarts() {
	const a = aim();
	const lines: string[] = [];
	let sum = 0;
	for (let i = 1; i <= 3; i++) {
		const r = rnd();
		let v = 0;
		let hit: string;
		if (r < 0.06 * a) {
			v = 50;
			hit = SD.darts.bull;
		} else if (r > 0.55 + a * 0.4) hit = SD.darts.miss;
		else {
			const n = 1 + Math.floor(rnd() * 20);
			const m = rnd() < 0.12 * a ? 3 : rnd() < 0.2 * a ? 2 : 1;
			v = n * m;
			hit = fmt(SD.darts.sector, { m: m === 3 ? 'T' : m === 2 ? 'D' : '', n, v });
		}
		sum += v;
		lines.push(fmt(SD.darts.throw, { i, hit }));
	}
	game.side.dartsBest = Math.max(game.side.dartsBest, sum);
	sfx(sum >= 60 ? 'discover' : 'click');
	const good = sum >= 60;
	lines.push(fmt(SD.darts.total, { sum, best: game.side.dartsBest }), good ? SD.darts.good : SD.darts.bad);
	open('', lines.join(String.fromCharCode(10)), [
		{ label: SD.darts.again, run: throwDarts },
		{ label: SD.darts.bye, run: close }
	]);
	if (good && !game.side.dartsGood) {
		game.side.dartsGood = true;
		approve(4, 'darts');
	}
}

function arcade() {
	open('', SD.arcade.intro, [
		{ label: SD.arcade.coin, run: spin },
		{ label: SD.arcade.bye, run: close }
	]);
}

function spin() {
	if (game.money < 1) {
		sfx('deny');
		return reply('', SD.arcade.poor);
	}
	game.money = Math.round((game.money - 1) * 100) / 100;
	game.stats.spent += 1;
	sfx('coin');
	const r = rnd();
	let text: string;
	if (r < 0.1) {
		const n = pick([4, 5, 6]);
		game.money += n;
		game.side.jackpots++;
		sfx('fanfare');
		text = fmt(SD.arcade.win, { n });
	} else if (r < 0.3) {
		game.money += 1;
		text = SD.arcade.small;
	} else text = pick(SD.arcade.lose);
	open('', text, [
		{ label: SD.arcade.coin, run: spin },
		{ label: SD.arcade.bye, run: close }
	]);
}

function jukebox() {
	// диджею нравится одна песня из трёх; какая — случайно на каждый вечер
	const fav = Math.floor((game.t * 7 + game.interactions) % 3);
	open('dj', SD.jukebox.intro, [
		...SD.jukebox.songs.map((label, i) => ({ label: label + ' · €1', run: () => song(i === fav) })),
		{ label: SD.jukebox.bye, run: close }
	]);
}

function song(liked: boolean) {
	if (game.money < 1) {
		sfx('deny');
		return reply('dj', SD.jukebox.poor);
	}
	game.money = Math.round((game.money - 1) * 100) / 100;
	game.stats.spent += 1;
	game.side.songs++;
	sfx('scratch');
	reply('dj', liked ? SD.jukebox.liked : SD.jukebox.meh);
	if (liked && !game.side.songLiked) {
		game.side.songLiked = true;
		approve(3, 'jukebox');
	}
}

function foosball() {
	open('crowd', SD.foosball.intro, [
		{ label: SD.foosball.play, run: playFoos },
		{ label: SD.foosball.bye, run: close }
	]);
}

function playFoos() {
	const win = rnd() < 0.3 + aim() * 0.35;
	const loser = Math.floor(rnd() * 9);
	const [a, b] = win ? [10, loser] : [loser, 10];
	sfx(win ? 'discover' : 'deny');
	if (win) game.side.foosWins++;
	open('crowd', fmt(win ? SD.foosball.win : SD.foosball.lose, { a, b }), [
		{ label: SD.foosball.play, run: playFoos },
		{ label: SD.foosball.bye, run: close }
	]);
	if (win && game.side.foosWins === 1) approve(2, 'foosball');
}

/** Подсказка «E — …» для объекта (движок спрашивает, можно ли с ним сейчас что-то сделать) */
export function promptFor(id: string): string {
	const P = T.prompts;
	switch (id) {
		case 'bartender':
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
		case 'mystery':
			return P.mystery;
		case 'liza':
			return game.f.lizaWasted && !game.f.lizaHelped && !game.f.lizaFollow ? P.helpLiza : P.talk;
		case 'foosball':
			return P.foosball;
		case 'arcade':
			return P.arcade;
		case 'darts':
			return P.darts;
		case 'jukebox':
			return P.jukebox;
		case 'staff':
			return P.staff;
		case 'busy':
			return P.busy;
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
	approve(CFG.approval.shout, 'shout');
	think('shouted');
}

/** Движок: пьяный игрок задел хрупкую вещь */
export function breakThing(id: string) {
	if (game.f.broken.includes(id) || game.drunk < CFG.breakFromDrunk) return false;
	if (rnd() > CFG.breakChance) return false;
	game.f.broken.push(id);
	sfx('crash');
	toast(pick(T.bartender.break), false);
	approve(CFG.approval.breakThing, 'breakThing');
	think('broke2', false);
	return true;
}

/** Движок: игрок перешёл в другую зону */
export function setArea(a: Area) {
	if (game.area === a) return;
	game.area = a;
	if (a === 'terrace' && game.t > 3) {
		think('terrace');
		game.later.push([game.t + 16, 'shoutHint']);
	}
	if (a === 'toilet') think('toilet');
}

/* ---------- прогресс вечера ---------- */

/** Обязательные дела для финала Лукаса */
export function allRequired() {
	const f = game.f;
	return f.vinylFixed && f.dishesDone && f.jokeDone && f.yarikSmoked && f.arturDone && f.lizaHelped;
}

/** Больше пить не на что: деньги, друзья, стакан-загадка и халява бармена исчерпаны */
export function sourcesExhausted() {
	const f = game.f;
	const bar = game.freeWins >= CFG.free.maxWins || game.freeTries >= 4;
	return game.money < CFG.drinks.beer.price && (f.yarikPaid || f.yarikSmoked) && f.arturDone && f.mysteryDrunk && bar;
}

/** Готов ли финал Лукаса (проверяется каждый кадр; срабатывает один раз) */
export function lucasReady() {
	const f = game.f;
	return f.lucasFinal === '' && f.allDoneAt >= 0 && game.t > f.allDoneAt + CFG.lucas.wait;
}

/** Чек-лист для паузы */
export function checklist() {
	const f = game.f;
	const I = T.checklist.items;
	return [
		{ id: 'vinyl', label: I.vinyl, done: f.vinylFixed },
		{ id: 'dishes', label: `${I.dishes} (${Math.min(CFG.dishesCount, f.dishesDelivered)}/${CFG.dishesCount})`, done: f.dishesDone },
		{ id: 'joke', label: I.joke, done: f.jokeDone },
		{ id: 'yarik', label: I.yarik, done: f.yarikSmoked },
		{ id: 'artur', label: I.artur, done: f.arturDone },
		{ id: 'liza', label: I.liza, done: f.lizaHelped }
		// Лукаса в списке нет: его приход — сюрприз финала (просьба автора 2026-12-10, без спойлеров)
	];
}

/** Подсказки о Лукасе — их Маша не даёт (она его не знает) */
const LUCAS_KEYS: HintKey[] = ['lucasNews', 'lucas', 'waitLucas', 'final'];

/** Актуальные дела по важности — для подсказок внутреннего голоса, Маши и строки задания */
function objectives(): HintKey[] {
	const f = game.f;
	const t = game.t;
	const out: HintKey[] = [];
	if (f.lizaFollow) out.push('lizaWhere');
	if (f.lucasPending) out.push('lucasNews');
	if (f.lizaWasted && !f.lizaHelped && !f.lizaFollow) out.push('liza');
	if (game.carry === 'lighter' && !f.arturDone) out.push('lighterBack');
	if (f.arturStarted && !f.lighterFound && game.carry !== 'lighter') out.push('lighter');
	if (!f.vinylFixed && t > 50) out.push('vinyl');
	if (!f.dishesDone && t > 80) out.push('dishes');
	if (!f.arturStarted && t > 110) out.push('artur');
	if (!f.yarikPaid && !f.yarikSmoked && t > 90) out.push('yarikDrink');
	if (!f.jokeDone && t > 140) out.push('joke');
	if (!f.yarikSmoked && t > 200) out.push('yarikSmoke');
	if (game.money < CFG.drinks.beer.price && ((!f.yarikPaid && !f.yarikSmoked) || !f.arturDone || game.freeWins < CFG.free.maxWins)) out.push('money');
	if (f.lucasArrived && f.lucasFinal === '' && !allRequired()) out.push('lucas', 'todo');
	if (!f.lucasArrived && !f.lucasPending && allRequired() && f.lucasFinal === '') out.push('waitLucas');
	return out;
}

/** Внутренний голос: подсказка по самому важному делу; ступень растёт с каждым разом, одно и то же не повторяет часто */
function hint() {
	const list = objectives();
	for (const key of list) {
		const lines = T.hints[key];
		const stage = game.hintStage[key] ?? 0;
		const last = game.hintLast[key] ?? -1e9;
		// самую точную подсказку повторяем не чаще, чем раз в три паузы
		if (stage >= lines.length && game.t - last < CFG.thoughts.hintGapSec * 3) continue;
		if (game.t - last < CFG.thoughts.hintGapSec * 1.5) continue;
		const line = lines[Math.min(stage, lines.length - 1)];
		game.hintStage[key] = Math.min(stage + 1, lines.length);
		game.hintLast[key] = game.t;
		showThought(line);
		return;
	}
}

/* ---------- ход времени и события вечера ---------- */

export function tick(dt: number) {
	if (game.mode !== 'play' && game.mode !== 'dialog') return;
	game.t += dt;
	const E = CFG.events;
	const f = game.f;
	if (game.mode === 'play') {
		if (CFG.soberPerMinute && game.drunk > 0 && game.drunk < CFG.maxDrunk) game.drunk = Math.max(0, game.drunk - (CFG.soberPerMinute * dt) / 60);
		if (game.high > 0) game.high = Math.max(CFG.high.floor, game.high - (CFG.high.perMinute * dt) / 60);
	}
	// кубик бармена
	if (game.roll && !game.roll.done) {
		game.roll.t += dt;
		if (game.roll.t >= ROLL_SEC) rollDone();
	}
	// Лиза напивается — не сразу, а когда вечер разгулялся
	if (!f.lizaWasted && ((game.t > E.lizaWastedAfter && (game.drunk >= E.lizaWastedDrunk || game.interactions >= E.lizaWastedInteractions)) || game.t > E.lizaWastedForce)) {
		f.lizaWasted = true;
		think('lizaWasted');
	}
	// Лукас НЕ приходит заранее, и о нём не предупреждают (просьба автора 2026-12-10): он появляется только в финале за стойкой.
	// Старая ветка «Ярик рассказывает, что Лукас пришёл» выключена (CFG.lucasEarly = false)
	if (CFG.lucasEarly && !f.lucasPending && !f.lucasArrived && ((f.lizaHelped && game.t > f.lizaHelpedAt + E.lucasAfterHelp) || game.t > E.lucasForce)) {
		f.lucasPending = true;
		think('lucasPending');
	}
	// финал: все дела сделаны — через несколько секунд Лиза и Лукас ждут игрока за стойкой
	if (f.allDoneAt < 0 && allRequired()) f.allDoneAt = game.t;
	if (game.mode === 'play' && lucasReady()) {
		f.lucasFinal = 'bar';
		f.lucasArrived = true;
		f.lucasPending = false;
		game.thought = '';
		sfx('discover');
		think('lucasBar', false);
	}

	if (game.thought && game.t > game.thoughtUntil) game.thought = '';
	if (game.later.length && !game.thought && game.later[0][0] < game.t) {
		const key = game.later.shift()![1];
		// подсказка про крик — только если игрок всё ещё на улице
		if (key !== 'shoutHint' || game.area === 'terrace' || game.area === 'street') think(key);
	}
	if (game.toasts.length && game.toasts[0].until < game.t) game.toasts = game.toasts.filter((x) => x.until >= game.t);
	if (game.mode !== 'play' || game.thought) return;
	// подсказка по делам вечера
	if (game.t > game.nextHint) {
		game.nextHint = game.t + CFG.thoughts.hintGapSec;
		hint();
		if (game.thought) return;
	}
	// случайная мысль, если давно было тихо
	if (game.t > game.nextRandom) {
		const R = CFG.thoughts;
		game.nextRandom = game.t + R.randomMinSec + rnd() * (R.randomMaxSec - R.randomMinSec);
		const pool = (game.drunk >= 55 ? T.thoughts.randomDrunk : T.thoughts.random).filter((x) => !game.seen.includes(x));
		if (pool.length) think(pick(pool));
	}
}

/** Текущее задание (строка в углу) */
export function task(): string {
	const f = game.f;
	const K = T.tasks;
	if (f.lucasFinal === 'bar') return K.lucasBar;
	if (f.lucasFinal === 'pouring') return K.lucasFinal;
	if (f.lizaFollow === 'toilet') return K.lizaFollow;
	if (f.lizaWasted && !f.lizaHelped) return K.liza;
	if (f.lucasPending) return K.lucasNews;
	if (game.carry === 'lighter' && !f.arturDone) return K.lighterBack;
	if (f.arturStarted && !f.lighterFound) return K.lighter;
	if (game.carry === 'dishes') return fmt(K.dishes, { n: f.dishesDelivered + game.dishes });
	if (allRequired() && f.lucasFinal === '') return K.final;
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
