/**
 * THE MIND MAZE — пиксельная графика: спрайты героини и Локи (по направлениям и кадрам ходьбы),
 * портреты для диалогов с выражениями лица, предметы (кассета, Джокер).
 * Всё нарисовано строками: символ → цвет палитры, '.' — прозрачно. Рисунки «запекаются» в маленькие холсты один раз.
 * Героиня — по фото-референсу автора: светлое каре-шегги с шторкой, большие тонкие очки, чёрная рубашка, цепочка.
 */

export type Pal = Record<string, string>;
export type Dir = 'down' | 'up' | 'left' | 'right';

export const HERO_PAL: Pal = {
	k: '#1b1626', h: '#f2e4b0', H: '#cdb57a', s: '#f3c9a4', S: '#d99d7c', r: '#ee9a8c', g: '#8c7b66', e: '#3d5a8a',
	w: '#ffffff', b: '#26232c', B: '#3e3a48', c: '#cfd3dc', p: '#2c2838', o: '#141118'
};
export const LOKI_PAL: Pal = {
	k: '#0d0b12', h: '#17161f', H: '#3b3f5c', s: '#eed3bf', S: '#caa58f', e: '#2f9a55', m: '#8a4552', y: '#e3b448',
	Y: '#a87b22', G: '#1f6e3c', g: '#123f22', p: '#17161e', o: '#0a0a0e', w: '#ffffff'
};

/* ---------- героиня 16×24: голова (13 строк) + тело (7) + ноги (4) ---------- */
const H_HEAD_DOWN = [
	'....kkkkkkkk....',
	'...khhhhhhhhk...',
	'..khhhhhhhhhhk..',
	'.khhhhhHHhhhhhk.',
	'.khhhsssssshhhk.',
	'.khggggssgggghk.',
	'.khgsegssgesghk.',
	'khhggggssgggghhk',
	'khhsrssssssrshhk',
	'khhsskwwwwksshhk',
	'khhhsSkkkkSshhhk',
	'.khhhsssssshhhk.',
	'.khhhkSssSkhhhk.'
];
const H_HEAD_UP = [
	'....kkkkkkkk....',
	'...khhhhhhhhk...',
	'..khhhhhhhhhhk..',
	'.khhhhhhhhhhhhk.',
	'.khhhhhhhhhhhhk.',
	'.khhhHhhhhHhhhk.',
	'.khhhHhhhhHhhhk.',
	'khhhhhhhhhhhhhhk',
	'khhhHhhhhhhHhhhk',
	'khhhHhhhhhhHhhhk',
	'khhhhhhhhhhhhhhk',
	'.khhhhhhhhhhhhk.',
	'.kHhhhhhhhhhhHk.'
];
const H_HEAD_SIDE = [
	'....kkkkkkk.....',
	'...khhhhhhhk....',
	'..khhhhhhhhhk...',
	'.khhhhhhhhhhhk..',
	'.khhhhhhhhhsssk.',
	'.khhhhhhhgggggk.',
	'.khhhhhhhgsesgk.',
	'.khhhhhhhgggggsk',
	'.khhhhhhhsssssk.',
	'.khhhhhhhssskwk.',
	'.khhhhhhhhsskk..',
	'.khhhhhhhhhsk...',
	'..khhhhhhhkSk...'
];
const H_BODY_DOWN = [
	'.khhbcbBBbcbhhk.',
	'.khbbbcbbcbbbhk.',
	'..kbbbbccbbbbk..',
	'..kbbbbbbbbbbk..',
	'.kbkbbbbbbbbkbk.',
	'.kskbbbbbbbbksk.',
	'..kkbbbbbbbbkk..'
];
const H_BODY_UP = [
	'.khhbbbbbbbbhhk.',
	'.khbbbbbbbbbbhk.',
	'..kbbbbbbbbbbk..',
	'..kbbbbbbbbbbk..',
	'.kbkbbbbbbbbkbk.',
	'.kskbbbbbbbbksk.',
	'..kkbbbbbbbbkk..'
];
const H_BODY_SIDE = [
	'...khhbbbbbck...',
	'...khbbbbbbbk...',
	'....kbbbbbbk....',
	'....kbbbbbbk....',
	'....kbbkbbbk....',
	'....kbbskbbk....',
	'....kkbbbbkk....'
];
const H_LEGS_FB = [
	['....kppkkppk....', '....kppkkppk....', '....kppkkppk....', '....kookkook....'],
	['....kppkkppk....', '....kppkkppk....', '....kookkppk....', '........kook....'],
	['....kppkkppk....', '....kppkkppk....', '....kppkkook....', '....kook........']
];
const H_LEGS_SIDE = [
	['.....kppppk.....', '.....kppppk.....', '.....kppppk.....', '.....koooooook..'],
	['.....kppppk.....', '....kpppkppk....', '...kppk..kppk...', '..kook....koook.'],
	['.....kppppk.....', '....kppkpppk....', '....kppkkppk....', '...kook.kooook..']
];

/* ---------- Локи 16×27: голова (11) + камзол (11) + ноги (5) ---------- */
const L_HEAD_DOWN = [
	'.....kkkkkk.....',
	'....khhhhhhk....',
	'...khhHHHHhhk...',
	'...khhhhhhhhk...',
	'...khsssssshk...',
	'...khSssssShk...',
	'..khhessssehhk..',
	'..khhsssssshhk..',
	'..khhssmmmshhk..',
	'..khhhsssshhhk..',
	'..khhhkSSkhhhk..'
];
const L_HEAD_UP = [
	'.....kkkkkk.....',
	'....khhhhhhk....',
	'...khhHHHHhhk...',
	'...khhhhhhhhk...',
	'...khhhhhhhhk...',
	'...khhHhhHhhk...',
	'..khhhhhhhhhhk..',
	'..khhHhhhhHhhk..',
	'..khhhhhhhhhhk..',
	'..khhhhhhhhhhk..',
	'...khhhhhhhhk...'
];
const L_HEAD_SIDE = [
	'.....kkkkkk.....',
	'....khhhhhhk....',
	'...khhhHHHHhk...',
	'...khhhhhhhhk...',
	'...khhhhhssssk..',
	'..khhhhhhsSssk..',
	'..khhhhhhssesk..',
	'..khhhhhhsssssk.',
	'..khhhhhhssmk...',
	'..khhhhhhhssk...',
	'..khhhhhhkSk....'
];
const L_BODY_DOWN = [
	'.kgyyyyyyyyyygk.',
	'kgGGyGGGGGGyGGgk',
	'kgGGyGGyyGGyGGgk',
	'kgGGyGgGGgGyGGgk',
	'kgGkyGGGGGGykGgk',
	'kgGkyGGyyGGykGgk',
	'kgGkyGGGGGGykGgk',
	'ksSkyGGGGGGyksSk',
	'..kkyGGGGGGykk..',
	'...kYGGkkGGYk...',
	'...kGkppppkGk...'
];
const L_BODY_GESTURE = [
	'.kgyyyyyyyyyygk.',
	'kgGGyGGGGGGyGGgk',
	'kgGGyGGyyGGyGGgk',
	'kgGGyGgGGgGyGGgk',
	'kgGkyGGGGGGyGGgk',
	'kgGkyGGyyGGyGGk.',
	'kgGkyGGGGGGyGk..',
	'ksSkyGGGGGGyk...',
	'..kkyGGGGGGykk..',
	'...kYGGkkGGYk...',
	'...kGkppppkGk...'
];
/** поднятая рука (жест) — рисуется поверх, справа от тела, может выходить за 16 px */
const L_ARM_UP = ['..kk.', '.ksSk', '.kssk', '..kGk', '..kGk', '.kGgk', '.kGk.', 'kGgk.', 'kGk..', 'gk...'];
const L_BODY_UP = [
	'.kgyyyyyyyyyygk.',
	'kgGGGGGGGGGGGGgk',
	'kgGGGGGggGGGGGgk',
	'kgGGGGGggGGGGGgk',
	'kgGkGGGggGGGkGgk',
	'kgGkGGGggGGGkGgk',
	'kgGkGGGggGGGkGgk',
	'ksSkGGGggGGGksSk',
	'..kkYGGggGGYkk..',
	'...kYGGkkGGYk...',
	'...kGkppppkGk...'
];
const L_BODY_SIDE = [
	'...kgyyyyyyk....',
	'...kGGGGyGGk....',
	'...kGGGGyGGk....',
	'...kGGGgyGGk....',
	'...kGGkGyGGk....',
	'...kGGkGyGGk....',
	'...kGGkGyGGk....',
	'...kGksSkGGk....',
	'...kYGGGGGYk....',
	'...kYGkppkk.....',
	'...kGkppppk.....'
];
const L_LEGS_FB = [
	['....kppkkppk....', '....kppkkppk....', '....kppkkppk....', '....kookkook....', '....kookkook....'],
	['....kppkkppk....', '....kppkkppk....', '....kookkppk....', '....kookkook....', '........kook....'],
	['....kppkkppk....', '....kppkkppk....', '....kppkkook....', '....kookkook....', '....kook........']
];
const L_LEGS_SIDE = [
	['.....kppppk.....', '.....kppppk.....', '.....kppppk.....', '.....kooooook...', '.....kkkkkkk....'],
	['....kpppkppk....', '...kppk..kppk...', '..kppk....kppk..', '.kook......kook.', '................'],
	['.....kppppk.....', '....kppkppk.....', '....kppkkppk....', '...kook.kooook..', '................']
];

/* ---------- запекание ---------- */
function bake(rows: string[], pal: Pal, extra?: { rows: string[]; x: number; y: number }): HTMLCanvasElement {
	const w = Math.max(...rows.map((r) => r.length)) + (extra ? 6 : 0);
	const c = document.createElement('canvas');
	c.width = w;
	c.height = rows.length;
	const g = c.getContext('2d')!;
	const put = (rs: string[], ox: number, oy: number) =>
		rs.forEach((r, y) => {
			for (let x = 0; x < r.length; x++) {
				const col = pal[r[x]];
				if (!col) continue;
				g.fillStyle = col;
				g.fillRect(ox + x, oy + y, 1, 1);
			}
		});
	put(rows, 0, 0);
	if (extra) put(extra.rows, extra.x, extra.y);
	return c;
}
function mirror(src: HTMLCanvasElement): HTMLCanvasElement {
	const c = document.createElement('canvas');
	c.width = src.width;
	c.height = src.height;
	const g = c.getContext('2d')!;
	g.translate(src.width, 0);
	g.scale(-1, 1);
	g.drawImage(src, 0, 0);
	return c;
}

export interface Sheet {
	/** кадры по направлению: [0] — стоит, [1], [2] — шаги */
	frames: Record<Dir, HTMLCanvasElement[]>;
	gesture?: HTMLCanvasElement;
	/** пиксельные строки (для растворения при исчезновении) */
	w: number;
	h: number;
}

function sheet(head: Record<'down' | 'up' | 'side', string[]>, body: Record<'down' | 'up' | 'side', string[]>, legsFB: string[][], legsSide: string[][], pal: Pal): Sheet {
	const down = legsFB.map((l) => bake([...head.down, ...body.down, ...l], pal));
	const up = legsFB.map((l) => bake([...head.up, ...body.up, ...l], pal));
	const right = legsSide.map((l) => bake([...head.side, ...body.side, ...l], pal));
	const left = right.map(mirror);
	return { frames: { down, up, right, left }, w: 16, h: down[0].height };
}

let cache: ReturnType<typeof build> | null = null;
export function art() {
	if (!cache) cache = build();
	return cache;
}

function build() {
	const hero = sheet({ down: H_HEAD_DOWN, up: H_HEAD_UP, side: H_HEAD_SIDE }, { down: H_BODY_DOWN, up: H_BODY_UP, side: H_BODY_SIDE }, H_LEGS_FB, H_LEGS_SIDE, HERO_PAL);
	const loki = sheet({ down: L_HEAD_DOWN, up: L_HEAD_UP, side: L_HEAD_SIDE }, { down: L_BODY_DOWN, up: L_BODY_UP, side: L_BODY_SIDE }, L_LEGS_FB, L_LEGS_SIDE, LOKI_PAL);
	loki.gesture = bake([...L_HEAD_DOWN, ...L_BODY_GESTURE, ...L_LEGS_FB[0]], LOKI_PAL, { rows: L_ARM_UP, x: 13, y: 7 });
	const portraits = {
		hero: Object.fromEntries(Object.entries(HERO_FACES).map(([k, f]) => [k, bake(face(HERO_PORTRAIT, f), HERO_PAL)])) as Record<string, HTMLCanvasElement>,
		loki: Object.fromEntries(Object.entries(LOKI_FACES).map(([k, f]) => [k, bake(face(LOKI_PORTRAIT, f), LOKI_PAL)])) as Record<string, HTMLCanvasElement>
	};
	return {
		hero,
		loki,
		portraits,
		tape: bake(TAPE, ITEM_PAL),
		joker: bake(JOKER, ITEM_PAL),
		/** тёмный силуэт героини — мелькает внутри «тумана» */
		shade: bake([...H_HEAD_DOWN, ...H_BODY_DOWN, ...H_LEGS_FB[0]], Object.fromEntries(Object.keys(HERO_PAL).map((k) => [k, '#3a2f66'])))
	};
}

/* ---------- портреты 24×24 + выражения (подмена строк глаз/рта) ---------- */
const HERO_PORTRAIT = [
	'........kkkkkkkk........',
	'......kkhhhhhhhhkk......',
	'.....khhhhhhhhhhhhk.....',
	'....khhhhhhhhhhhhhhk....',
	'...khhhhhhhHHhhhhhhhk...',
	'...khhhhhHssssHhhhhhk...',
	'..khhhhhHssssssHhhhhhk..',
	'..khhhhsssssssssshhhhk..',
	'..khhhgggggssggggghhhk..',
	'..khhhgseegssgeesghhhk..',
	'..khhhgsewgssgwesghhhk..',
	'..khhhgggggssggggghhhk..',
	'..khhhsrssssssssrshhhk..',
	'..khhhssskwwwwkssshhhk..',
	'..khhhsssskkkksssshhhk..',
	'..khhhhsssssssssshhhhk..',
	'..khhhhhsssssssshhhhhk..',
	'..khhhhhhkSssSkhhhhhhk..',
	'.khhhhhbbbSssSbbbhhhhhk.',
	'.khhhhbbbbcsscbbbbhhhhk.',
	'kbhhhbbbbbbccbbbbbbhhhbk',
	'kbbhbbbBbbbccbbbBbbbhbbk',
	'kbbbbbbBbbbbbbbbBbbbbbbk',
	'kbbbbbbbbbbbbbbbbbbbbbbk'
];
type FaceMod = [row: number, col: number, str: string][];
const HERO_EYES = (l9: string, r9: string, l10: string, r10: string): FaceMod => [
	[9, 6, l9],
	[9, 13, r9],
	[10, 6, l10],
	[10, 13, r10]
];
const HERO_FACES: Record<string, FaceMod> = {
	smile: [...HERO_EYES('gseeg', 'geesg', 'gsewg', 'gwesg'), [13, 6, 'ssskwwwwksss'], [14, 6, 'sssskkkkssss']],
	neutral: [...HERO_EYES('gseeg', 'geesg', 'gsewg', 'gwesg'), [13, 6, 'sssskkkkssss'], [14, 6, 'ssssssssssss']],
	surprised: [...HERO_EYES('gseeg', 'geesg', 'gseeg', 'geesg'), [13, 6, 'ssssskksssss'], [14, 6, 'ssssskksssss']],
	annoyed: [...HERO_EYES('gkkkg', 'gkkkg', 'gseeg', 'geesg'), [13, 6, 'sssskkkkssss'], [14, 6, 'ssssssssssss']],
	sad: [...HERO_EYES('gsssg', 'gsssg', 'gseeg', 'geesg'), [13, 6, 'sssskkkkssss'], [14, 6, 'ssskssssksss']]
};
/** портрет Локи: левая половина, правая — зеркально (лицо симметрично, ухмылка — выражением) */
const LOKI_HALF = [
	'........kkkk',
	'......kkhhHH',
	'.....khhHHhh',
	'....khhhhhhh',
	'....khhhhhhh',
	'...khhhhssss',
	'...khhhsssss',
	'...khhhskkss',
	'...khhhseess',
	'...khhhssssS',
	'...khhhsssss',
	'...khhhhssss',
	'...khhhhsskk',
	'...khhhhhsss',
	'...khhhhhhSs',
	'..khhhhhhhkS',
	'..khhhhyyyyS',
	'.khhhyGGGyyg',
	'.khhyGGGGGyg',
	'kgyGGGGGGGyg',
	'kgyGGGGGGGyg',
	'kgyGGgGGGGyg',
	'kgyGGGGGGGYg',
	'kgyGGGGGGGYg'
];
const LOKI_PORTRAIT = LOKI_HALF.map((r) => r + [...r].reverse().join(''));
const SMIRK: FaceMod = [[11, 8, 'ssssssks']];
const LOKI_FACES: Record<string, FaceMod> = {
	smirk: SMIRK,
	smile: [[11, 8, 'skssssks']],
	neutral: [],
	brow: [...SMIRK, [6, 8, 'kk'], [7, 8, 'ss']],
	serious: [[7, 8, 'skk'], [7, 13, 'kks']]
};
/** Строки портрета нормализуются до 24 символов (лишнее обрезается) и подменяются выражением */
function face(base: string[], mods: FaceMod): string[] {
	const rows = base.map((r) => (r + '.'.repeat(24)).slice(0, 24));
	for (const [row, col, str] of mods) rows[row] = rows[row].slice(0, col) + str + rows[row].slice(col + str.length);
	return rows;
}

/* ---------- предметы ---------- */
const ITEM_PAL: Pal = {
	k: '#0d0b12', g: '#1f6e3c', G: '#2f9a55', w: '#f1e9d2', y: '#e3b448', Y: '#a87b22', P: '#7b5cff', s: '#f3c9a4', r: '#d0324a'
};
const TAPE = [
	'.kkkkkkkkkkkkkk.',
	'kggggggggggggggk',
	'kgwwwwwwwwwwwwgk',
	'kgwGGGGGGGGGGwgk',
	'kgwwkkwwwwkkwwgk',
	'kgwkyykwwkyykwgk',
	'kgwwkkwwwwkkwwgk',
	'kggggkkkkkkggggk',
	'kgggkyyyyyykgggk',
	'.kkkkkkkkkkkkkk.'
];
const JOKER = [
	'.kkkkkkkkkk.',
	'kyyyyyyyyyyk',
	'kywwwwwwwwyk',
	'kywGwwwwPwyk',
	'kywGGwwPPwyk',
	'kywwGGPPwwyk',
	'kywwyGPywwyk',
	'kywwwssswwyk',
	'kywwskskswyk',
	'kywwsrrrswyk',
	'kywwwssswwyk',
	'kywwGPGPwwyk',
	'kywwwwwwwwyk',
	'kyPwwwwwwwyk',
	'kyyyyyyyyyyk',
	'.kkkkkkkkkk.'
];
export const SPRITE_ROWS = { H_HEAD_DOWN, H_HEAD_UP, H_HEAD_SIDE, H_BODY_DOWN, H_BODY_UP, H_BODY_SIDE, L_HEAD_DOWN, L_HEAD_UP, L_HEAD_SIDE, L_BODY_DOWN, L_BODY_UP, L_BODY_SIDE, L_BODY_GESTURE, TAPE, JOKER };
export const PORTRAIT_ROWS = { HERO_PORTRAIT, LOKI_PORTRAIT };
